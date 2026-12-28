import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { Orden } from '../../modelos/orden';
import { crearEvento } from '../../pruebas/eventos-de-prueba';
import { crearOrden } from '../../pruebas/ordenes-de-prueba';
import { Redireccion } from '../../servicios/redireccion';

const orden = crearOrden();
const URL_ORDEN = `${environment.apiUrl}/ordenes/${orden.id}`;

describe('PaginaOrden', () => {
  let http: HttpTestingController;
  const ir = vi.fn();

  beforeEach(() => {
    ir.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes, withComponentInputBinding()),
        { provide: Redireccion, useValue: { ir } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  async function abrir(cambios: Partial<Orden> = {}, consulta = '') {
    const arnes = await RouterTestingHarness.create(`/ordenes/${orden.id}${consulta}`);
    http.expectOne(URL_ORDEN).flush({ ...orden, ...cambios });
    http.expectOne(`${environment.apiUrl}/eventos/1`).flush(crearEvento());
    await arnes.fixture.whenStable();
    const pagina = arnes.routeNativeElement!;
    return {
      arnes,
      pagina,
      titulo: () => pagina.querySelector('h1')!.textContent,
      boton: () => pagina.querySelector<HTMLButtonElement>('button.accion'),
    };
  }

  it('pendiente: contador, total y noindex', async () => {
    const { pagina, boton } = await abrir();
    expect(pagina.querySelector('app-contador-orden')).toBeTruthy();
    expect(boton()!.textContent).toContain('Pagar $1,300');
    expect(document.querySelector('meta[name="robots"]')!.getAttribute('content')).toBe('noindex');
  });

  it('sin hora límite: se puede pagar y no hay contador', async () => {
    const { pagina, boton } = await abrir({ expiraEn: null });
    expect(pagina.querySelector('app-contador-orden')).toBeNull();
    expect(boton()!.textContent).toContain('Pagar');
  });

  it('?pago=exitoso con orden pendiente no confirma ni deja pagar', async () => {
    const { titulo, boton } = await abrir({}, '?pago=exitoso');
    expect(titulo()).toBe('Confirmando tu pago');
    expect(boton()).toBeNull();
  });

  it('?pago=cancelado avisa que no hubo cobro', async () => {
    const { pagina, boton } = await abrir({}, '?pago=cancelado');
    expect(pagina.textContent).toContain('No se hizo ningún cobro');
    expect(boton()).toBeTruthy();
  });

  it('cancelada y pagada muestran su sello', async () => {
    const cancelada = await abrir({ estado: 'cancelada' }, '?pago=exitoso');
    expect(cancelada.pagina.querySelector('app-estampa')!.textContent).toBe('Vencida');
    expect(cancelada.pagina.querySelector('a.accion')!.getAttribute('href')).toBe('/eventos/1');
  });

  it('pagada', async () => {
    const { titulo } = await abrir({ estado: 'pagada' });
    expect(titulo()).toBe('Pago confirmado');
  });

  it('paga una sola vez y solo sale hacia Stripe', async () => {
    const { boton } = await abrir();
    boton()!.click();
    boton()!.click();
    http.expectOne(`${URL_ORDEN}/pago`).flush({ url: 'https://checkout.stripe.com/c/pay/x' });
    expect(ir).toHaveBeenCalledExactlyOnceWith('https://checkout.stripe.com/c/pay/x');
  });

  it('no sigue una dirección ajena', async () => {
    const { arnes, boton, pagina } = await abrir();
    boton()!.click();
    http.expectOne(`${URL_ORDEN}/pago`).flush({ url: 'https://malo.example/pago' });
    await arnes.fixture.whenStable();
    expect(ir).not.toHaveBeenCalled();
    expect(pagina.textContent).toContain('no es de Stripe');
  });

  it('con 409 al pagar muestra el estado real', async () => {
    const { arnes, boton, titulo } = await abrir();
    boton()!.click();
    http.expectOne(`${URL_ORDEN}/pago`).flush({ message: 'está cancelada' }, { status: 409, statusText: 'Conflict' });
    http.expectOne(URL_ORDEN).flush({ ...orden, estado: 'cancelada' });
    await arnes.fixture.whenStable();
    expect(titulo()).toBe('Tu apartado venció');
  });

  it.each([[404, 'Esa orden no existe'], [400, 'Enlace incompleto'], [500, 'No pudimos ver tu orden']])('error %i', async (status, texto) => {
    const arnes = await RouterTestingHarness.create(`/ordenes/${orden.id}`);
    http.expectOne(URL_ORDEN).flush({ message: 'x' }, { status: status as number, statusText: 'x' });
    await arnes.fixture.whenStable();
    expect(arnes.routeNativeElement!.textContent).toContain(texto);
  });
});
