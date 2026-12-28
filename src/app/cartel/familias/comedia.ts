import { Azar } from '../azar';
import type { Dibujo, Forma, Tinta } from '../diseno-cartel';
import { circulo, colocar, estrella, poligono, Punto, rectangulo } from '../trazos';

/** Formas juguetonas: una cara hecha de recortes que se ríe. */
export function dibujarComedia(azar: Azar): Dibujo {
  const lado = azar.elegir([-1, 1]);
  const mirada = azar.entre(-0.6, 0.6);
  const cara = azar.elegir<Tinta>(['turquesa', 'amarillo']);
  const confeti = cara === 'turquesa' ? 'amarillo' : 'turquesa';

  const recortes = Array.from({ length: 22 }, (_, i) => {
    const angulo = (i / 22) * Math.PI * 2;
    const x = 200 + Math.cos(angulo) * azar.entre(158, 205);
    const y = 300 + Math.sin(angulo) * azar.entre(160, 285);
    const r = azar.entre(9, 21);
    return azar.elegir([
      () => circulo(x, y, r),
      () => poligono(colocar([[-r, -r * 0.4], [r, -r * 0.4], [r, r * 0.4], [-r, r * 0.4]], x, y, azar.entre(0, 3))),
      () => estrella(x, y, 3, r * 1.2, r * 0.6, azar.entre(0, 3)),
    ])();
  }).join('');

  const ojo = (signo: number, r: number): Forma[] => {
    const x = 200 + signo * 56;
    const y = 246 - signo * lado * 12;
    return [
      { d: circulo(x, y, r), tinta: 'papel' },
      { d: circulo(x + Math.sin(mirada) * r * 0.45, y + r * 0.3, r * 0.5), tinta: 'negro' },
      { d: rectangulo(x - r * 0.9, y - r - 24 - azar.entre(0, 9), r * 1.8, 11), tinta: 'negro' },
    ];
  };

  const dientes = Array.from({ length: 6 }, (_, i) => rectangulo(116 + i * 28.6, 316, 25, 24)).join('');

  return {
    fondo: 'rosa',
    panel: cara,
    capas: [
      { opaca: false, formas: [{ d: recortes, tinta: confeti }] },
      {
        opaca: true,
        formas: [{ d: estrella(200, 296, 14, 172, 142, azar.entre(0, 0.4)), tinta: cara }],
      },
      {
        opaca: true,
        formas: [
          ...ojo(-1, 39),
          ...ojo(1, 33),
          { d: 'M96 316H304C304 390 262 432 200 432S96 390 96 316Z', tinta: 'negro' },
          { d: 'M140 404C150 372 178 372 200 386C222 372 250 372 260 404C244 423 224 432 200 432S156 423 140 404Z', tinta: 'bermellon' },
          { d: dientes, tinta: 'papel' },
          { d: circulo(200 + lado * 4, 290, 17), tinta: 'bermellon' },
        ],
      },
    ],
    corte: [[0, azar.entre(0.7, 1)], [0.3, 0.15], [0.36, 0.75], [0.7, 0], [0.76, 0.6], [1, azar.entre(0, 0.3)]],
  };
}
