import { Azar } from '../azar';
import type { Dibujo, Tinta } from '../diseno-cartel';
import { circulo, colocar, estrella, poligono, Punto, trama } from '../trazos';

const PALETAS: readonly { fondo: Tinta; franjas: Tinta; boleto: Tinta }[] = [
  { fondo: 'turquesa', franjas: 'amarillo', boleto: 'bermellon' },
  { fondo: 'rosa', franjas: 'turquesa', boleto: 'amarillo' },
  { fondo: 'amarillo', franjas: 'rosa', boleto: 'turquesa' },
];

/** Para lo que no encaja en otra familia: franjas y un boleto gigante. */
export function dibujarGeneral(azar: Azar): Dibujo {
  const paleta = azar.elegir(PALETAS);
  const angulo = azar.elegir([-1, 1]) * azar.entre(0.18, 0.34);
  const puntas = azar.entero(5, 9);

  const franjas = Array.from({ length: 9 }, (_, i) =>
    poligono(colocar([[-420, -18], [420, -18], [420, 18], [-420, 18]], 200, i * 76 - 4, -angulo * 1.6)),
  ).join('');

  const boleto: Punto[] = [[-150, -82], [150, -82]];
  for (let i = 0; i < 8; i++) boleto.push([150 - (i % 2 ? 0 : 13), -72 + i * 20.5]);
  boleto.push([150, 82], [-150, 82]);
  for (let i = 7; i >= 0; i--) boleto.push([-150 + (i % 2 ? 0 : 13), -72 + i * 20.5]);

  const perforacion = colocar(Array.from({ length: 7 }, (_, i): Punto => [82, -66 + i * 22]), 200, 300, angulo);

  return {
    fondo: paleta.fondo,
    panel: paleta.fondo,
    capas: [
      { opaca: false, formas: [{ d: franjas, tinta: paleta.franjas }] },
      { opaca: true, formas: [{ d: poligono(colocar(boleto, 200, 300, angulo, 1.08)), tinta: paleta.boleto }] },
      {
        opaca: false,
        formas: [
          { d: estrella(200 - Math.cos(angulo) * 38, 300 - Math.sin(angulo) * 38, puntas, 70, 32, angulo), tinta: 'negro' },
          { d: perforacion.map(([x, y]) => circulo(x, y, 5)).join(''), tinta: 'negro' },
          { d: trama({ x: -10, y: -10, ancho: 420, alto: 150 }, 14, (_, y) => (140 - y) / 150), tinta: 'azul' },
        ],
      },
    ],
    corte: [[0, 1], [1, 0]],
  };
}
