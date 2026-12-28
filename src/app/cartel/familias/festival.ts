import { Azar } from '../azar';
import type { Dibujo, Forma } from '../diseno-cartel';
import { circulo, estallido, hoja, Punto, trama } from '../trazos';

/** Sol, hojas y viento. */
export function dibujarFestival(azar: Azar): Dibujo {
  const lado = azar.elegir([-1, 1]);
  const sol = { x: 200 - lado * azar.entre(14, 34), y: azar.entre(262, 280), r: azar.entre(82, 92) };

  /** Ráfaga que avanza y se enrosca. */
  const viento = (y: number, largo: number, r: number, grosor: number): Forma => {
    const x = lado > 0 ? -30 : 430;
    const s = lado;
    const giro = s > 0 ? 0 : 1;
    return {
      d: `M${x} ${y}q${s * 60} ${-20} ${s * largo * 0.5} 0t${s * largo * 0.5} 0a${r} ${r} 0 1 ${giro} ${-s * r} ${-r}`,
      tinta: 'papel',
      trazo: grosor,
    };
  };

  const planta = (x: number, y: number, pares: number, escala: number, inclinacion: number) => {
    let d = '';
    for (let i = 0; i < pares; i++) {
      const alto = i / pares;
      const px = x + Math.sin(inclinacion) * i * 34 * escala;
      const py = y - i * 34 * escala;
      const largo = (104 - alto * 46) * escala;
      d += hoja(px, py, largo, 21 * escala, -0.5 + inclinacion);
      d += hoja(px, py, largo, 21 * escala, Math.PI + 0.5 + inclinacion);
    }
    return d + hoja(x + Math.sin(inclinacion) * pares * 34 * escala, y - pares * 34 * escala + 16, 76 * escala, 17 * escala, -Math.PI / 2 + inclinacion);
  };

  return {
    fondo: 'amarillo',
    panel: 'turquesa',
    capas: [
      {
        opaca: false,
        formas: [
          { d: estallido(sol.x, sol.y, 24, sol.r + 14, (i) => (i % 2 ? 500 : sol.r + 58), 0.42, azar.entre(0, 1)), tinta: 'rosa' },
          { d: circulo(sol.x, sol.y, sol.r), tinta: 'bermellon' },
        ],
      },
      {
        opaca: true,
        formas: [viento(196, azar.entre(250, 300), 24, 13), viento(262, azar.entre(170, 210), 17, 13), viento(330, azar.entre(270, 320), 27, 13)],
      },
      {
        opaca: false,
        formas: [
          { d: planta(200 + lado * 116, 520, 6, 1.12, lado * 0.1), tinta: 'turquesa' },
          { d: planta(200 - lado * 126, 540, 5, 1, -lado * 0.14), tinta: 'turquesa' },
          { d: planta(200, 560, 4, 0.95, 0.03), tinta: 'azul' },
          { d: trama({ x: -10, y: 430, ancho: 420, alto: 180 }, 14, (_, y) => (y - 430) / 150), tinta: 'azul' },
        ],
      },
    ],
    corte: Array.from({ length: 21 }, (_, i): Punto => [i / 20, 0.5 + 0.5 * Math.sin((i / 20) * Math.PI * 2 + 1)]),
  };
}
