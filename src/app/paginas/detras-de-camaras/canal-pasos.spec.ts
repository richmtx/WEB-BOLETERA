import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { CanalDePrueba, ocultarPestana } from '../../pruebas/canal-de-prueba';
import { COMPRA, crearFalla, crearPaso } from '../../pruebas/pasos-de-prueba';
import { CADA_CONSULTA, CanalPasos } from './canal-pasos';

const BITACORA = `${environment.apiUrl}/ordenes/abc/bitacora`;

describe('CanalPasos', () => {
  let canal: CanalPasos;
  let http: HttpTestingController;
  const ids = () => canal.pasos().map(({ id }) => id);

  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse('2026-12-29T03:40:00Z') });
    vi.stubGlobal('EventSource', CanalDePrueba);
    CanalDePrueba.abiertos = [];
    TestBed.configureTestingModule({
      providers: [CanalPasos, provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    canal = TestBed.inject(CanalPasos);
    canal.abrir('abc');
  });

  afterEach(() => {
    canal.cerrar();
    ocultarPestana(false);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('separa el historial de lo que llega en vivo e ignora mensajes rotos', () => {
    expect(CanalDePrueba.ultimo.url).toBe(`${BITACORA}/en-vivo`);
    CanalDePrueba.ultimo.abrir(COMPRA.slice(0, 2));
    expect(canal.conexion()).toBe('en-vivo');
    vi.advanceTimersByTime(5000);
    CanalDePrueba.ultimo.mandar(COMPRA[2]);
    CanalDePrueba.ultimo.onmessage!({ data: '{mal' });
    CanalDePrueba.ultimo.onmessage!({ data: '{"id":99,"tipo":"otro"}' });
    expect(ids()).toEqual([31, 34, 35]);
    expect(canal.pasos().map((paso) => canal.esHistorial(paso))).toEqual([true, true, false]);
  });

  it('al cortarse dice "reconectando" y el historial repetido no duplica', () => {
    CanalDePrueba.ultimo.abrir(COMPRA.slice(0, 3));
    CanalDePrueba.ultimo.cortar();
    expect(canal.conexion()).toBe('reconectando');
    CanalDePrueba.ultimo.abrir(COMPRA);
    expect(canal.conexion()).toBe('en-vivo');
    expect(ids()).toEqual(COMPRA.map(({ id }) => id));
    expect(CanalDePrueba.abiertos).toHaveLength(1);
  });

  it('respaldo: si la API rechaza el canal, consulta cada 3 segundos', () => {
    CanalDePrueba.ultimo.rechazar();
    vi.advanceTimersByTime(0);
    http.expectOne(BITACORA).flush(COMPRA.slice(0, 2));
    expect(canal.conexion()).toBe('sondeo');
    vi.advanceTimersByTime(CADA_CONSULTA - 100);
    http.expectNone(BITACORA);
    vi.advanceTimersByTime(100);
    http.expectOne(BITACORA).flush(COMPRA.slice(0, 3));
    expect(ids()).toEqual([31, 34, 35]);
    expect(canal.esHistorial(COMPRA[1])).toBe(true);
    expect(canal.esHistorial(COMPRA[2])).toBe(false);

    vi.advanceTimersByTime(CADA_CONSULTA);
    http.expectOne(BITACORA).error(new ProgressEvent('error'));
    expect(canal.conexion()).toBe('reconectando');
    vi.advanceTimersByTime(CADA_CONSULTA);
    http.expectOne(BITACORA).flush(COMPRA);
    expect(canal.conexion()).toBe('sondeo');
  });

  it('se cierra solo al terminar el recorrido', () => {
    CanalDePrueba.ultimo.abrir([...COMPRA, crearPaso(45, 'correo_enviado', 42_000)]);
    vi.advanceTimersByTime(1100);
    expect(CanalDePrueba.ultimo.readyState).toBe(2);
    expect(canal.conexion()).toBe('cerrado');
    ocultarPestana(true);
    ocultarPestana(false);
    expect(CanalDePrueba.abiertos).toHaveLength(1);
  });

  it('al salir de la página no deja nada abierto', () => {
    CanalDePrueba.ultimo.rechazar();
    vi.advanceTimersByTime(0);
    http.expectOne(BITACORA).flush(COMPRA);
    TestBed.resetTestingModule();
    vi.advanceTimersByTime(CADA_CONSULTA * 3);
    http.expectNone(BITACORA);
    expect(CanalDePrueba.abiertos.every(({ readyState }) => readyState === 2)).toBe(true);
  });

  it('con la pestaña oculta se desconecta y al volver se pone al día', () => {
    CanalDePrueba.ultimo.abrir(COMPRA.slice(0, 2));
    ocultarPestana(true);
    expect(CanalDePrueba.ultimo.readyState).toBe(2);
    ocultarPestana(false);
    expect(CanalDePrueba.abiertos).toHaveLength(2);
    CanalDePrueba.ultimo.abrir(COMPRA);
    expect(ids()).toHaveLength(6);
  });

  it('en vivo, la cuenta ignora un reloj desajustado', () => {
    CanalDePrueba.ultimo.abrir(COMPRA);
    vi.advanceTimersByTime(2000);
    // La falla dice haber ocurrido a otra hora que la de este equipo.
    const falla = crearFalla(50, 1, 42_000, 5_000);
    CanalDePrueba.ultimo.mandar(falla);
    expect(canal.limiteDe(falla)).toBe(Date.now() + 5_000);
  });

  it('del historial, la cuenta nunca pasa de la espera real', () => {
    const vieja = crearFalla(50, 1, 42_000, 5_000);
    const futura = crearFalla(52, 2, 86_400_000, 10_000);
    CanalDePrueba.ultimo.abrir([...COMPRA, vieja, futura]);
    expect(canal.limiteDe(vieja)).toBeLessThan(Date.now());
    expect(canal.limiteDe(futura)).toBe(Date.now() + 10_000);
  });

  it('una lista vacía se confirma preguntándola', () => {
    CanalDePrueba.ultimo.abrir();
    expect(canal.sinPasos()).toBe(false);
    vi.advanceTimersByTime(800);
    http.expectOne(BITACORA).flush([]);
    expect(canal.sinPasos()).toBe(true);
  });
});
