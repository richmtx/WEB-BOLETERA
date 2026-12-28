import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { Evento } from '../../modelos/evento';
import { crearEvento } from '../../pruebas/eventos-de-prueba';

const URL_EVENTO = `${environment.apiUrl}/eventos/1`;
const URL_ORDENES = `${environment.apiUrl}/ordenes`;

describe('DetalleEvento', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes, withComponentInputBinding())],
    });
    http = TestBed.inject(HttpTestingController);
  });

  const pausa = () => new Promise((listo) => setTimeout(listo, 5));

  async function abrir(cambios: Partial<Evento> = {}) {
    const arnes = await RouterTestingHarness.create('/eventos/1');
    await pausa();
    http.expectOne(URL_EVENTO).flush(crearEvento({ fecha: '2999-01-01T00:00:00Z', ...cambios }));
    await arnes.fixture.whenStable();
    const pagina = arnes.routeNativeElement!;
    const escribir = (id: string, valor: string) => {
      const campo = pagina.querySelector<HTMLInputElement>(`#${id}`)!;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    };
    return { arnes, pagina, escribir, enviar: () => pagina.querySelector<HTMLButtonElement>('button[type=submit]')!.click() };
  }

  it('cambia la cantidad y el total, sin pasar del límite', async () => {
    const { arnes, pagina } = await abrir({ boletosDisponibles: 3 });
    const mas = pagina.querySelector<HTMLButtonElement>('[aria-label="Agregar un boleto"]')!;
    for (let i = 0; i < 5; i++) {
      mas.click();
      await arnes.fixture.whenStable();
    }
    expect(pagina.querySelector('output')!.textContent).toContain('3 boletos');
    expect(pagina.querySelector('.total')!.textContent).toContain('$1,950');
    expect(mas.getAttribute('aria-disabled')).toBe('true');
  });

  it('cuenta dos toques seguidos antes de repintar', async () => {
    const { arnes, pagina } = await abrir();
    const mas = pagina.querySelector<HTMLButtonElement>('[aria-label="Agregar un boleto"]')!;
    mas.click();
    mas.click();
    await arnes.fixture.whenStable();
    expect(pagina.querySelector('output')!.textContent).toContain('3 boletos');
  });

  it('muestra los errores junto a cada campo y no envía', async () => {
    const { arnes, pagina, enviar } = await abrir();
    enviar();
    await arnes.fixture.whenStable();
    expect(pagina.querySelector('#error-nombre')).toBeTruthy();
    expect(pagina.querySelector('#error-correo')).toBeTruthy();
    http.expectNone(URL_ORDENES);
  });

  it('envía una sola orden con los cuatro datos y, si no alcanza, conserva lo escrito', async () => {
    const { arnes, pagina, escribir, enviar } = await abrir();
    escribir('nombre', ' Ana ');
    escribir('correo', 'ana@example.com');
    enviar();
    enviar();
    const peticion = http.expectOne(URL_ORDENES);
    expect(peticion.request.body).toEqual({ eventoId: 1, nombreComprador: 'Ana', correoComprador: 'ana@example.com', cantidad: 1 });
    peticion.flush({ message: 'No hay boletos suficientes: quedan 2' }, { status: 409, statusText: 'Conflict' });
    http.expectOne(URL_EVENTO).flush(crearEvento({ fecha: '2999-01-01T00:00:00Z', boletosDisponibles: 2 }));
    await arnes.fixture.whenStable();
    expect(pagina.querySelector('.aviso')!.textContent).toContain('quedan 2');
    expect(pagina.querySelector<HTMLInputElement>('#nombre')!.value).toBe(' Ana ');
  });

  it.each([
    [{ boletosDisponibles: 0 }, 'No quedan boletos'],
    [{ fecha: '2020-01-01T00:00:00Z' }, 'Este evento ya pasó'],
  ])('sin venta: %o', async (cambios, texto) => {
    const { pagina } = await abrir(cambios);
    expect(pagina.textContent).toContain(texto);
    expect(pagina.querySelector('form')).toBeNull();
  });
});
