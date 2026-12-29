import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { crearOrden } from '../../pruebas/ordenes-de-prueba';
import { COMPRA, crearFalla, crearPaso } from '../../pruebas/pasos-de-prueba';
import { AccesoCamaras } from './acceso-camaras';
import { InterruptorFalla } from './interruptor-falla';

const orden = crearOrden();
const URL_ORDEN = `${environment.apiUrl}/ordenes/${orden.id}`;
let http: HttpTestingController;

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  http = TestBed.inject(HttpTestingController);
});

describe('InterruptorFalla', () => {
  async function montar(fallasCorreoSimuladas = 0) {
    const vista = TestBed.createComponent(InterruptorFalla);
    vista.componentRef.setInput('orden', { ...orden, fallasCorreoSimuladas });
    const cambio = vi.fn();
    const caduco = vi.fn();
    vista.componentInstance.cambio.subscribe(cambio);
    vista.componentInstance.caduco.subscribe(caduco);
    await vista.whenStable();
    const boton = () => vista.nativeElement.querySelector('button') as HTMLButtonElement | null;
    const pedir = () => http.expectOne({ method: 'POST', url: `${URL_ORDEN}/fallas-correo` });
    return { vista, cambio, caduco, boton, pedir };
  }

  it('empieza como diga la orden y manda 3 al encender', async () => {
    const { boton, pedir, cambio } = await montar();
    expect(boton()!.getAttribute('aria-checked')).toBe('false');
    boton()!.click();
    boton()!.click(); // Un segundo toque mientras se envía no cuenta.
    const envio = pedir();
    expect(envio.request.body).toEqual({ cantidad: 3 });
    envio.flush({ cantidad: 3 });
    expect(cambio).toHaveBeenCalledExactlyOnceWith(3);
  });

  it('encendido, manda 0 al apagar', async () => {
    const { boton, pedir } = await montar(3);
    expect(boton()!.getAttribute('aria-checked')).toBe('true');
    boton()!.click();
    expect(pedir().request.body).toEqual({ cantidad: 0 });
  });

  it('404 lo oculta, 409 pide revisar la orden y otro error se explica', async () => {
    const falla = async (status: number) => {
      const montado = await montar();
      montado.boton()!.click();
      montado.pedir().flush({ message: 'x' }, { status, statusText: 'x' });
      await montado.vista.whenStable();
      return montado;
    };
    expect((await falla(404)).boton()).toBeNull();
    expect((await falla(409)).caduco).toHaveBeenCalledOnce();
    const otro = await falla(500);
    expect(otro.boton()).toBeTruthy();
    expect(otro.vista.nativeElement.textContent).toContain('No se pudo cambiar');
  });
});

describe('AccesoCamaras', () => {
  async function montar(pasos: unknown) {
    const vista = TestBed.createComponent(AccesoCamaras);
    vista.componentRef.setInput('ordenId', orden.id);
    vista.autoDetectChanges();
    await vi.waitFor(() => http.expectOne(`${URL_ORDEN}/bitacora`).flush(pasos as never));
    await vista.whenStable();
    return vista.nativeElement as HTMLElement;
  }

  it('lleva al tablero', async () => {
    const acceso = await montar([]);
    expect(acceso.querySelector('a')!.getAttribute('href')).toBe(`/ordenes/${orden.id}/detras-de-camaras`);
    expect(acceso.classList.contains('fallando')).toBe(false);
  });

  it('invita a verlo en vivo si el correo está fallando', async () => {
    const acceso = await montar([...COMPRA, crearFalla(50, 1, 42_000, 5_000)]);
    expect(acceso.classList.contains('fallando')).toBe(true);
    expect(acceso.textContent).toContain('Verlo en vivo');
  });

  it('ya recuperado, lo cuenta sin alarma', async () => {
    const acceso = await montar([...COMPRA, crearFalla(50, 1, 42_000, 5_000), crearPaso(51, 'correo_enviado', 47_000)]);
    expect(acceso.classList.contains('fallando')).toBe(false);
    expect(acceso.textContent).toContain('se recuperó solo');
  });
});
