import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { Orden } from '../../modelos/orden';
import { Paso } from '../../modelos/paso';
import { CanalDePrueba } from '../../pruebas/canal-de-prueba';
import { crearEvento } from '../../pruebas/eventos-de-prueba';
import { crearOrden } from '../../pruebas/ordenes-de-prueba';
import { COMPRA, crearFalla, crearPaso } from '../../pruebas/pasos-de-prueba';

const orden = crearOrden();
const URL_ORDEN = `${environment.apiUrl}/ordenes/${orden.id}`;

describe('DetrasDeCamaras', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    vi.stubGlobal('EventSource', CanalDePrueba);
    CanalDePrueba.abiertos = [];
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes, withComponentInputBinding())],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => vi.unstubAllGlobals());

  async function abrir(pasos: readonly Paso[], cambios: Partial<Orden> = {}) {
    const arnes = await RouterTestingHarness.create(`/ordenes/${orden.id}/detras-de-camaras`);
    http.expectOne(URL_ORDEN).flush({ ...orden, ...cambios });
    http.expectOne(`${environment.apiUrl}/eventos/1`).flush(crearEvento());
    CanalDePrueba.ultimo.abrir(pasos);
    await arnes.fixture.whenStable();
    const pagina = arnes.routeNativeElement!;
    return { arnes, pagina, titulo: () => pagina.querySelector('.ahora h2')?.textContent };
  }

  it('enseña las seis estaciones, pide noindex y se puede ir a pagar', async () => {
    const { pagina, titulo } = await abrir(COMPRA.slice(0, 1));
    expect([...pagina.querySelectorAll('.nombre')].map((n) => n.textContent)).toEqual([
      'Apartado',
      'Pago',
      'Aviso de Stripe',
      'Cola',
      'Boletos',
      'Correo',
    ]);
    await vi.waitFor(() => expect(titulo()).toBe('Esperando el pago'));
    expect(pagina.querySelector('.claro')!.getAttribute('href')).toBe(`/ordenes/${orden.id}`);
    expect(document.querySelector('meta[name="robots"]')!.getAttribute('content')).toBe('noindex');
  });

  it('abre la explicación de una estación y Escape la cierra con el foco en su botón', async () => {
    const { arnes, pagina } = await abrir(COMPRA.slice(0, 1));
    const cola = pagina.querySelectorAll<HTMLButtonElement>('app-estacion-metro button')[3];
    cola.click();
    await arnes.fixture.whenStable();
    expect(cola.getAttribute('aria-expanded')).toBe('true');
    expect(pagina.querySelector('app-ficha-estacion')!.textContent).toContain('BullMQ');
    pagina.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await arnes.fixture.whenStable();
    expect(pagina.querySelector('app-ficha-estacion')).toBeNull();
    expect(document.activeElement).toBe(cola);
  });

  it('una falla enseña su cuenta, sus intentos y que es simulada', async () => {
    const { pagina } = await abrir([]);
    const ahora = Date.now() - Date.parse(crearPaso(1, 'orden_apartada', 0).creadoEn);
    CanalDePrueba.ultimo.mandar(crearFalla(50, 3, ahora, 20_000));
    await vi.waitFor(() => expect(pagina.querySelector('app-averia-correo')).toBeTruthy());
    const averia = pagina.querySelector('app-averia-correo')!;
    expect(averia.querySelector('b')!.textContent).toMatch(/^00:(20|19)$/);
    expect(averia.querySelector('strong')!.textContent).toBe('3 de 8');
    expect(averia.querySelectorAll('.usada')).toHaveLength(3);
    expect(averia.textContent).toContain('Falla simulada a propósito');
    expect(averia.textContent).toContain('FALLA_SIMULADA');
  });

  it('una falla real y agotada no enseña ninguna cuenta', async () => {
    const { pagina, titulo } = await abrir([crearFalla(50, 8, 0, null, false)], { estado: 'pagada' });
    await vi.waitFor(() => expect(titulo()).toBe('El correo se detuvo'));
    const averia = pagina.querySelector('app-averia-correo')!;
    expect(averia.querySelector('.cuenta')).toBeNull();
    expect(averia.textContent).toContain('Falla real');
  });

  it('orden vencida', async () => {
    const vencida = [crearPaso(80, 'orden_expirada', 900_000)];
    const { pagina, titulo } = await abrir(vencida, { estado: 'cancelada' });
    await vi.waitFor(() => expect(titulo()).toBe('El apartado venció'));
    expect(pagina.querySelector('.corte')).toBeTruthy();
    expect(pagina.querySelector('.claro')).toBeNull();
  });

  it('ponerse al día en una orden terminada: nunca invita a pagar y habla en pasado', async () => {
    const completa = [...COMPRA, crearFalla(42, 1, 41_300, 5_000), crearPaso(45, 'correo_enviado', 47_000)];
    const { arnes, pagina, titulo } = await abrir(completa.slice(0, 1), { estado: 'pagada' });
    // El primer paso se ve antes de que llegue el resto del historial.
    const vistos = new Set<string>();
    const mirar = () => {
      arnes.detectChanges();
      expect(pagina.querySelector('.claro')).toBeNull();
      expect(pagina.querySelector('app-mapa-metro')!.textContent).not.toContain('En curso');
      vistos.add(pagina.querySelector('.ahora')?.textContent ?? '');
    };
    mirar();
    CanalDePrueba.ultimo.mandar(...completa.slice(1));
    await vi.waitFor(
      () => {
        mirar();
        expect(titulo()).toContain('se recuperó solo');
      },
      { timeout: 9000, interval: 40 },
    );
    const textos = [...vistos].join('|');
    for (const pasado of ['Boletos apartados', 'Página de pago creada', 'Correo en su cola', 'ya ocurrió']) {
      expect(textos).toContain(pasado);
    }
    expect(textos).not.toMatch(/Esperando el pago|Pagando en Stripe|Enviando el correo|lo va a reintentar/);
  }, 12_000);

  it('"Ir a pagar" depende de la orden: está desde el primer paso y se va al pagar o al vencer', async () => {
    const pendiente = await abrir(COMPRA.slice(0, 2));
    await vi.waitFor(() => expect(pendiente.pagina.querySelector('.claro')).toBeTruthy());
    // Llega el pago: se va de inmediato, aunque la animación siga en el paso anterior.
    CanalDePrueba.ultimo.mandar(...COMPRA.slice(2));
    pendiente.arnes.detectChanges();
    expect(pendiente.pagina.querySelector('.claro')).toBeNull();
  });

  it('"Ir a pagar" desaparece cuando se acaba el tiempo', async () => {
    const { arnes, pagina } = await abrir(COMPRA.slice(0, 1), { expiraEn: new Date(Date.now() + 600).toISOString() });
    arnes.detectChanges();
    expect(pagina.querySelector('.claro')).toBeTruthy();
    await vi.waitFor(() => expect(pagina.querySelector('.claro')).toBeNull(), { timeout: 3000 });
  });

  it('orden antigua sin recorrido: lo dice y suelta el canal', async () => {
    const { pagina, titulo } = await abrir([], { estado: 'pagada' });
    await vi.waitFor(() => http.expectOne(`${URL_ORDEN}/bitacora`).flush([]), { timeout: 2000 });
    await vi.waitFor(() => expect(titulo()).toBe('Sin recorrido guardado'));
    expect(pagina.querySelector('app-registro-tecnico')).toBeNull();
    expect(CanalDePrueba.ultimo.readyState).toBe(2);
  });

  it.each([
    [404, 'Esa orden no existe'],
    [400, 'Enlace incompleto'],
    [0, 'No hay señal'],
  ])('error %i: "%s", sin abrir ningún canal', async (status, titulo) => {
    const arnes = await RouterTestingHarness.create(`/ordenes/${orden.id}/detras-de-camaras`);
    const consulta = http.expectOne(URL_ORDEN);
    if (status) consulta.flush({ message: 'x' }, { status, statusText: 'x' });
    else consulta.error(new ProgressEvent('error'));
    await arnes.fixture.whenStable();
    expect(arnes.routeNativeElement!.textContent).toContain(titulo);
    expect(CanalDePrueba.abiertos).toHaveLength(0);
  });
});
