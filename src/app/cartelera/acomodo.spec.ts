import { elegirAnchos } from './acomodo';

describe('elegirAnchos', () => {
  it('llena todas las filas sin dejar huecos', () => {
    for (const columnas of [2, 3, 4]) {
      for (let cantidad = 2; cantidad <= 40; cantidad++) {
        const anchos = elegirAnchos(cantidad, columnas);
        expect(anchos).toHaveLength(cantidad);
        let ocupadas = 0;
        for (const ancho of anchos) {
          ocupadas += ancho ? 2 : 1;
          expect(ocupadas).toBeLessThanOrEqual(columnas);
          if (ocupadas === columnas) ocupadas = 0;
        }
        expect(ocupadas).toBe(0);
      }
    }
  });

  it('resuelve los casos extremos', () => {
    expect(elegirAnchos(0, 3)).toEqual([]);
    expect(elegirAnchos(1, 3)).toEqual([true]);
    expect(elegirAnchos(3, 1)).toEqual([false, false, false]);
  });
});
