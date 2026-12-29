import { crearFalla, crearPaso, COMPRA } from '../../pruebas/pasos-de-prueba';
import { describir } from './contenido';
import { juntarPasos, leerRecorrido, medirEspera } from './recorrido';

const estados = (pasos: Parameters<typeof leerRecorrido>[0]) =>
  leerRecorrido(pasos).estaciones.map(({ estado }) => estado);

describe('juntarPasos', () => {
  it('ordena por id aunque no sean consecutivos ni lleguen en orden', () => {
    const revueltos = [COMPRA[3], COMPRA[0], COMPRA[5], COMPRA[1]];
    expect(juntarPasos([], revueltos).map(({ id }) => id)).toEqual([31, 34, 39, 41]);
  });

  it('el historial repetido no duplica nada y conserva la misma lista', () => {
    expect(juntarPasos(COMPRA, COMPRA)).toBe(COMPRA);
    expect(juntarPasos(COMPRA.slice(0, 3), COMPRA)).toHaveLength(6);
    expect(juntarPasos([], [COMPRA[0], COMPRA[0]])).toHaveLength(1);
  });
});

describe('leerRecorrido', () => {
  it('estado de cada estación conforme avanza la compra', () => {
    const p = 'pendiente';
    const l = 'lista';
    expect(estados([])).toEqual([p, p, p, p, p, p]);
    expect(estados(COMPRA.slice(0, 1))).toEqual([l, 'activa', p, p, p, p]);
    // Abrir la página de Stripe no es haber pagado.
    expect(estados(COMPRA.slice(0, 2))).toEqual([l, 'activa', p, p, p, p]);
    expect(estados(COMPRA.slice(0, 3))).toEqual([l, l, l, 'activa', p, p]);
    expect(estados(COMPRA.slice(0, 4))).toEqual([l, l, l, l, 'activa', p]);
    expect(estados(COMPRA.slice(0, 5))).toEqual([l, l, l, l, l, 'activa']);
    expect(estados(COMPRA)).toEqual([l, l, l, l, l, 'activa']);
    const completa = [...COMPRA, crearPaso(45, 'correo_enviado', 42_000)];
    expect(estados(completa)).toEqual([l, l, l, l, l, l]);
    expect(leerRecorrido(completa)).toMatchObject({ fin: 'entregado', averia: null, ultima: 5 });
  });

  it('anota el tiempo real desde la estación anterior', () => {
    const { estaciones } = leerRecorrido([...COMPRA, crearPaso(45, 'correo_enviado', 42_246)]);
    expect(estaciones.map(({ lapso }) => lapso)).toEqual([null, 8_200, 32_800, 244, 2, 1_000]);
  });

  it('un paso que falta no rompe el recorrido ni inventa su hora', () => {
    const { estaciones } = leerRecorrido([COMPRA[0], ...COMPRA.slice(2)]);
    expect(estaciones[1]).toMatchObject({ estado: 'lista', paso: null, lapso: null });
    expect(estaciones[2].lapso).toBe(41_000);
  });

  it('falla, se recupera y resume cuánto tardó', () => {
    const fallas = [crearFalla(50, 1, 42_000, 5_000), crearFalla(52, 2, 47_100, 10_000), crearFalla(55, 3, 57_200, 20_000)];
    const rota = leerRecorrido([...COMPRA, ...fallas]);
    expect(rota.estaciones[5].estado).toBe('averiada');
    expect(rota.fin).toBeNull();
    expect(rota.averia).toMatchObject({ fallas: 3, espera: 20_000, recuperadaEn: null });

    const sana = leerRecorrido([...COMPRA, ...fallas, crearPaso(58, 'correo_enviado', 77_300)]);
    expect(sana.estaciones[5].estado).toBe('lista');
    expect(sana.averia!.recuperadaEn).toBe(35_300);
    expect(describir(sana, 1).titulo.replace(/\u00a0/g, ' ')).toBe('Falló 3 veces y se recuperó solo en 35 s');
  });

  it('sin más intentos queda detenida, sin espera inventada', () => {
    const recorrido = leerRecorrido([...COMPRA, crearFalla(60, 8, 700_000, null, false)]);
    expect(recorrido.fin).toBe('detenido');
    expect(recorrido.estaciones[5].estado).toBe('detenida');
    expect(recorrido.averia!.espera).toBeNull();
    expect(describir(recorrido, 1).titulo).toBe('El correo se detuvo');
  });

  it('si Stripe repite el aviso y el correo revive, deja de estar detenido', () => {
    const pasos = [...COMPRA, crearFalla(60, 8, 700_000, null), crearFalla(70, 1, 800_000, 5_000)];
    expect(leerRecorrido(pasos)).toMatchObject({ fin: null, averia: { fallas: 2, espera: 5_000 } });
  });

  it('vencida: la línea se corta, aunque un aviso llegue tarde', () => {
    const vencida = [...COMPRA.slice(0, 2), crearPaso(80, 'orden_expirada', 900_000)];
    const cerradas = ['lista', 'cerrada', 'cerrada', 'cerrada', 'cerrada', 'cerrada'];
    expect(estados(vencida)).toEqual(cerradas);
    const tarde = leerRecorrido([...vencida, crearPaso(81, 'aviso_recibido', 901_000)]);
    expect(tarde.fin).toBe('vencida');
    expect(tarde.ultima).toBe(1);
    expect(describir(tarde, 1).texto).toContain('el boleto regresó a la venta');
    expect(describir(tarde, 3).texto).toContain('los 3 boletos regresaron a la venta');
  });
});

it('medirEspera nunca es negativa', () => {
  expect(medirEspera(crearFalla(1, 1, 0, 5_000))).toBe(5_000);
  expect(medirEspera(crearFalla(1, 1, 0, -10))).toBe(0);
  expect(medirEspera(COMPRA[0])).toBeNull();
});
