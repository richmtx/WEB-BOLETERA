import { PLANO_ALTO, PLANO_ANCHO, reposar, trazarViaje, ubicar } from './trazo';

describe.each([PLANO_ANCHO, PLANO_ALTO])('el riel en un plano de $ancho × $alto', (plano) => {
  it('cada tramo une dos estaciones', () => {
    for (let i = 0; i < 5; i++) {
      expect(ubicar(plano, i, 0)).toEqual(plano.estaciones[i]);
      expect(ubicar(plano, i, 1)).toEqual(plano.estaciones[i + 1]);
    }
  });

  it('las estaciones caben en el plano', () => {
    for (const [x, y] of plano.estaciones) {
      expect(x - plano.radio).toBeGreaterThanOrEqual(0);
      expect(x + plano.radio).toBeLessThanOrEqual(plano.ancho);
      expect(y - plano.radio).toBeGreaterThanOrEqual(0);
      expect(y + plano.radio).toBeLessThanOrEqual(plano.alto);
    }
  });

  it.each([
    [0, 1],
    [1, 4],
    [3, 0],
  ])('el boleto sale de %i y se estaciona en %i sin saltos', (desde, hasta) => {
    const viaje = trazarViaje(plano, desde, hasta);
    expect(viaje[0]).toEqual(reposar(plano, desde));
    expect(viaje.at(-1)).toEqual(reposar(plano, hasta));
    const pasos = viaje.slice(1).map((c, i) => Math.hypot(c.x - viaje[i].x, c.y - viaje[i].y));
    expect(Math.max(...pasos)).toBeLessThan(plano.radio);
  });
});
