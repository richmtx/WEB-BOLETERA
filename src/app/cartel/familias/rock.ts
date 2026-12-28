import { Azar } from '../azar';
import type { Dibujo, Forma, Tinta } from '../diseno-cartel';
import { colocar, estallido, poligono, Punto } from '../trazos';

const RAYO: Punto[] = [[20, -150], [-62, 14], [-12, 14], [-44, 150], [66, -34], [12, -34], [62, -150]];
const CUERPO: Punto[] = [[-13, -30], [13, -30], [98, 118], [52, 134], [0, 58], [-52, 134], [-98, 118]];
const BRAZO: Punto[] = [[-7, -178], [7, -178], [9, 10], [-9, 10]];
const CABEZA: Punto[] = [[-9, -172], [-22, -196], [2, -232], [18, -188], [9, -172]];
const PASTILLA: Punto[] = [[-17, 0], [17, 0], [17, 9], [-17, 9]];
const PUENTE: Punto[] = [[-17, 24], [17, 24], [17, 33], [-17, 33]];

const PALETAS: readonly { fondo: Tinta; estallido: Tinta; rayo: Tinta; frente: Tinta }[] = [
  { fondo: 'amarillo', estallido: 'bermellon', rayo: 'papel', frente: 'negro' },
  { fondo: 'bermellon', estallido: 'azul', rayo: 'amarillo', frente: 'papel' },
  { fondo: 'turquesa', estallido: 'amarillo', rayo: 'papel', frente: 'negro' },
];

/** Rayos y formas duras. */
export function dibujarRock(azar: Azar): Dibujo {
  const paleta = azar.elegir(PALETAS);
  const giro = azar.entre(0, Math.PI);
  const largos = Array.from({ length: 30 }, () => azar.entre(150, 460));
  const lado = azar.elegir([-1, 1]);
  const conGuitarra = azar.elegir([true, false]);

  const rayo = (x: number, y: number, angulo: number, escala: number, tinta: Tinta): Forma => ({
    d: poligono(colocar(RAYO, x, y, angulo, escala)),
    tinta,
  });

  const angulo = lado * azar.entre(0.42, 0.6);
  const guitarra = (puntos: Punto[], tinta: Tinta): Forma => ({
    d: poligono(colocar(puntos, 200 - lado * 20, 308, angulo, 0.96)),
    tinta,
  });

  return {
    fondo: paleta.fondo,
    panel: paleta.fondo,
    capas: [
      { opaca: false, formas: [{ d: estallido(200, 300, 15, 34, (i) => largos[i], 0.5, giro), tinta: paleta.estallido }] },
      {
        opaca: true,
        formas: conGuitarra
          ? [rayo(200 + lado * 66, 262, lado * 0.2, 1.05, paleta.rayo), rayo(200 - lado * 128, 330, lado * -0.15, 0.72, paleta.rayo)]
          : [rayo(200, 300, lado * 0.12, 1.5, paleta.rayo)],
      },
      {
        opaca: true,
        formas: conGuitarra
          ? [guitarra(CUERPO, paleta.frente), guitarra(BRAZO, paleta.frente), guitarra(CABEZA, paleta.frente), guitarra(PASTILLA, 'bermellon'), guitarra(PUENTE, 'bermellon')]
          : [rayo(200 - lado * 118, 322, lado * 0.3, 0.86, paleta.frente), rayo(200 + lado * 122, 286, lado * -0.12, 0.98, paleta.frente)],
      },
    ],
    corte: Array.from({ length: 12 }, (_, i): Punto => [i / 11, i % 2 ? azar.entre(0, 0.3) : azar.entre(0.7, 1)]),
  };
}
