import { Azar } from '../azar';
import type { Dibujo, Forma } from '../diseno-cartel';
import { circulo, estrella, mar, onda, Punto, trama } from '../trazos';

/** Curvas y luna. */
export function dibujarBoleros(azar: Azar): Dibujo {
  const lado = azar.elegir([-1, 1]);
  const luna = { x: 200 + lado * azar.entre(4, 26), y: azar.entre(252, 266), r: azar.entre(112, 122) };
  const sombra = { x: luna.x + lado * 62, y: luna.y - 34, r: luna.r * 1.02 };
  const fase = azar.entre(0, 90);

  const estrellas = Array.from({ length: 16 }, () => {
    const x = azar.entre(10, 390);
    const y = azar.entre(16, 380);
    const r = azar.entre(4, 11);
    return Math.hypot(x - luna.x, y - luna.y) > luna.r + 16 ? estrella(x, y, 4, r, r * 0.28, Math.PI / 2) : '';
  }).join('');

  const cuerdas: Forma[] = Array.from({ length: 5 }, (_, i) => ({
    d: onda(372 + i * 9, 58 - i * 7, 330, fase),
    tinta: 'papel',
    trazo: 2.4,
  }));

  return {
    fondo: 'azul',
    panel: 'rosa',
    capas: [
      {
        opaca: true,
        formas: [
          { d: circulo(luna.x, luna.y, luna.r), tinta: 'rosa' },
          { d: estrellas, tinta: 'papel' },
        ],
      },
      {
        opaca: false,
        formas: [
          {
            d: trama({ x: luna.x - luna.r, y: luna.y - luna.r, ancho: luna.r * 2, alto: luna.r * 2 }, 13, (x, y) => {
              const dentro = luna.r - 5 - Math.hypot(x - luna.x, y - luna.y);
              const fuera = Math.hypot(x - sombra.x, y - sombra.y) - sombra.r;
              return dentro > 0 && fuera > 0 ? 0.2 + fuera / 62 : 0;
            }),
            tinta: 'bermellon',
          },
        ],
      },
      {
        opaca: true,
        formas: [
          { d: mar(408, 62, 330, fase, 640), tinta: 'bermellon' },
          { d: mar(452, 54, 290, fase + 60, 640), tinta: 'negro' },
          ...cuerdas,
        ],
      },
    ],
    corte: Array.from({ length: 25 }, (_, i): Punto => [i / 24, 0.5 + 0.5 * Math.sin((i / 24) * Math.PI * 3 + fase)]),
  };
}
