/** Lugar de un boleto en el abanico, en anchos y altos de boleto. */
export interface Pose {
  x: number;
  y: number;
  giro: number;
  escala: number;
  opacidad: number;
}

/** Cuántos boletos se asoman de cada lado del que está al frente */
export const VECINOS = 2;

const ACOSTADO = { x: [0, 0.18, 0.3], y: [0, 0.035, 0.12], giro: [0, 6, 11.5], apartar: 0.36 };
const PARADO = { x: [0, 0.2, 0.36], y: [0, 0.025, 0.08], giro: [0, 9, 17], apartar: 0.46 };
const ESCALA = [1, 0.96, 0.92];

/** Distancia con signo al boleto del frente, por el camino más corto: la baraja da la vuelta. */
export function medirDistancia(indice: number, activo: number, total: number): number {
  const adelante = (indice - activo + total) % total;
  return adelante > total / 2 ? adelante - total : adelante;
}

/** Cartas en la mano. Con el boleto volteado, las demás se apartan y se oscurecen. */
export function acomodar(distancia: number, horizontal: boolean, volteado: boolean): Pose {
  const lugar = Math.min(Math.abs(distancia), VECINOS);
  const lado = Math.sign(distancia);
  const forma = horizontal ? ACOSTADO : PARADO;
  const aparte = volteado && lado ? 1 : 0;
  return {
    x: lado * (forma.x[lugar] + aparte * forma.apartar),
    y: forma.y[lugar] + aparte * 0.05,
    giro: lado * (forma.giro[lugar] + aparte * 3),
    escala: ESCALA[lugar] - aparte * 0.08,
    opacidad: Math.abs(distancia) > VECINOS ? 0 : aparte ? 0.3 : 1,
  };
}
