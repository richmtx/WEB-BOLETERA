import { Azar } from '../azar';
import type { Dibujo, Forma } from '../diseno-cartel';
import { circulo, estallido, polar, poligono, Punto, rectangulo } from '../trazos';

/** Relojes detenidos detrás de un telón. */
export function dibujarTeatro(azar: Azar): Dibujo {
  const lado = azar.elegir([-1, 1]);
  const abertura = azar.entre(70, 84);

  const reloj = (x: number, y: number, r: number): Forma[] => {
    const hora = azar.entre(0, Math.PI * 2);
    const minuto = hora + azar.entre(1.2, 4.6);
    const manecilla = (angulo: number, largo: number, ancho: number) =>
      poligono([
        polar(x, y, ancho, angulo - Math.PI / 2),
        polar(x, y, largo, angulo),
        polar(x, y, ancho, angulo + Math.PI / 2),
        polar(x, y, ancho * 2.4, angulo + Math.PI),
      ]);
    return [
      { d: circulo(x, y, r), tinta: 'negro' },
      { d: circulo(x, y, r * 0.86), tinta: 'papel' },
      { d: estallido(x, y, 12, r * 0.64, (i) => r * (i % 3 ? 0.74 : 0.8), 0.16), tinta: 'negro' },
      { d: manecilla(minuto, r * 0.7, r * 0.05), tinta: 'negro' },
      { d: manecilla(hora, r * 0.46, r * 0.075), tinta: 'bermellon' },
    ];
  };

  /** Cortina recogida: ancha arriba y abajo, ceñida a media altura. */
  const cortina = (signo: number) => {
    const x = (distancia: number) => 200 + signo * distancia;
    return `M${x(260)} -20L${x(abertura * 0.5)} -20C${x(abertura)} 190 ${x(abertura + 20)} 300 ${x(158)} 372C${x(128)} 440 ${x(126)} 520 ${x(120)} 620L${x(260)} 620Z`;
  };
  const pliegues = (signo: number): Forma[] =>
    [0.34, 0.6, 0.84].map((parte) => {
      const x = (distancia: number) => 200 + signo * distancia;
      const arriba = abertura * 0.5 + (220 - abertura * 0.5) * parte;
      return {
        d: `M${x(arriba)} -20C${x(arriba + 26)} 180 ${x(166 + parte * 16)} 290 ${x(164 + parte * 26)} 372C${x(150 + parte * 30)} 440 ${x(140 + parte * 50)} 520 ${x(136 + parte * 60)} 620`,
        tinta: 'negro',
        trazo: 5,
      };
    });
  const lazo = (signo: number) => rectangulo(200 + signo * 178 - 34, 364, 68, 15);

  return {
    fondo: 'amarillo',
    panel: 'negro',
    capas: [
      { opaca: false, formas: [{ d: estallido(200, 262, 20, 0, () => 520, 0.46, azar.entre(0, 1)), tinta: 'rosa' }] },
      {
        opaca: true,
        formas: [
          ...reloj(200 + lado * 72, 398, 44),
          ...reloj(200 - lado * 74, 404, 31),
          ...reloj(200, 276, 98),
        ],
      },
      {
        opaca: true,
        formas: [
          { d: cortina(-1) + cortina(1), tinta: 'bermellon' },
          ...pliegues(-1),
          ...pliegues(1),
          { d: lazo(-1) + lazo(1), tinta: 'amarillo' },
        ],
      },
    ],
    corte: Array.from({ length: 41 }, (_, i): Punto => [i / 40, 1 - Math.abs(Math.sin((i / 40) * Math.PI * 5))]),
  };
}
