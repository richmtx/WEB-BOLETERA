import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Paso } from '../../modelos/paso';
import { ocultarPestana } from '../../pruebas/canal-de-prueba';
import { COMPRA, crearFalla, crearPaso } from '../../pruebas/pasos-de-prueba';
import { CanalPasos } from './canal-pasos';
import { calcularRestante, Reproductor, RITMO } from './reproductor';

describe('Reproductor', () => {
  const pasos = signal<readonly Paso[]>([]);
  let historial = false;
  let limite = 0;
  let funcion: Reproductor;

  beforeEach(() => {
    vi.useFakeTimers();
    pasos.set([]);
    historial = false;
    TestBed.configureTestingModule({
      providers: [
        Reproductor,
        { provide: CanalPasos, useValue: { pasos, esHistorial: () => historial, limiteDe: () => limite } },
      ],
    });
    funcion = TestBed.inject(Reproductor);
    TestBed.tick();
  });

  afterEach(() => {
    ocultarPestana(false);
    vi.useRealTimers();
  });

  /** Avanza el reloj dejando que las señales reaccionen. */
  function pasar(ms: number): void {
    for (let i = 0; i < ms; i += 50) {
      vi.advanceTimersByTime(Math.min(50, ms - i));
      TestBed.tick();
    }
  }
  function llega(...nuevos: Paso[]): void {
    pasos.update((lista) => [...lista, ...nuevos]);
    TestBed.tick();
  }

  it('forma los pasos que llegan juntos y los muestra de uno en uno', () => {
    llega(...COMPRA);
    expect(funcion.visibles()).toHaveLength(1);
    pasar(RITMO.normal);
    expect(funcion.visibles()).toHaveLength(2);
    expect(funcion.alDia()).toBe(false);
    pasar(RITMO.normal * 5);
    expect(funcion.visibles()).toHaveLength(6);
    expect(funcion.alDia()).toBe(true);
  });

  it('el historial se cuenta más rápido', () => {
    historial = true;
    llega(...COMPRA);
    pasar(RITMO.historial * 5);
    expect(funcion.alDia()).toBe(true);
  });

  it('cuenta regresiva: baja cada segundo, llega a cero y no sigue', () => {
    limite = Date.now() + 5_000;
    llega(crearFalla(50, 1, 0, 5_000));
    expect(funcion.restante()).toBe(5_000);
    pasar(1_000);
    expect(funcion.restante()).toBe(4_000);
    pasar(6_000);
    expect(funcion.restante()).toBe(0);
  });

  it('sin próximo intento no hay cuenta', () => {
    llega(crearFalla(50, 8, 0, null));
    expect(funcion.restante()).toBeNull();
    expect(funcion.recorrido().fin).toBe('detenido');
  });

  it('repite solo al terminar, con las esperas acortadas, y vuelve al presente', () => {
    limite = Date.now() + 20_000;
    llega(COMPRA[0], crearFalla(50, 1, 42_000, 20_000));
    pasar(3_000);
    expect(funcion.puedeRepetir()).toBe(false);
    llega(crearPaso(55, 'correo_enviado', 62_100));
    pasar(1_000);
    expect(funcion.puedeRepetir()).toBe(true);

    funcion.repetir();
    TestBed.tick();
    expect(funcion.repitiendo()).toBe(true);
    expect(funcion.visibles()).toHaveLength(1);
    pasar(RITMO.repetido);
    expect(funcion.restante()).toBe(20_000);
    pasar(2_000);
    expect(funcion.restante()).toBe(0);
    pasar(RITMO.fallaRepetida + RITMO.repetido);
    expect(funcion.repitiendo()).toBe(false);
    expect(funcion.recorrido().fin).toBe('entregado');
  });

  it('una repetición se puede terminar antes', () => {
    llega(...COMPRA, crearPaso(45, 'correo_enviado', 42_000));
    pasar(RITMO.normal * 7);
    funcion.repetir();
    TestBed.tick();
    funcion.terminarRepeticion();
    TestBed.tick();
    expect(funcion.repitiendo()).toBe(false);
    expect(funcion.alDia()).toBe(true);
  });

  it('con la pestaña oculta se detiene y al volver continúa', () => {
    llega(...COMPRA);
    ocultarPestana(true);
    TestBed.tick();
    pasar(10_000);
    expect(funcion.visibles()).toHaveLength(1);
    ocultarPestana(false);
    TestBed.tick();
    pasar(RITMO.normal * 6);
    expect(funcion.alDia()).toBe(true);
  });
});

it('calcularRestante acorta la espera pero enseña los segundos reales', () => {
  const cuenta = { inicio: 1_000, real: 20_000, enPantalla: 2_000 };
  expect(calcularRestante(cuenta, 1_000)).toBe(20_000);
  expect(calcularRestante(cuenta, 2_000)).toBe(10_000);
  expect(calcularRestante(cuenta, 9_000)).toBe(0);
  expect(calcularRestante({ ...cuenta, enPantalla: 0 }, 1_000)).toBe(0);
});
