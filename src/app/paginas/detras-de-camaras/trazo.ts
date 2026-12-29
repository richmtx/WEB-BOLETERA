import { Punto } from '../../cartel/trazos';

/** Dónde va cada cosa en el mapa. Las medidas son unidades del SVG. */
export interface Plano {
  ancho: number;
  alto: number;
  radio: number;
  acostado: boolean;
  estaciones: readonly Punto[];
  /** Dónde se estaciona el boleto, contado desde el centro de cada estación */
  reposos: readonly Punto[];
}

const LUGARES = [0, 1, 2, 3, 4, 5];

/** Las de arriba llevan su letrero arriba y las de abajo, abajo: así la línea nunca lo cruza. */
export const PLANO_ANCHO: Plano = {
  ancho: 1200,
  alto: 440,
  radio: 58,
  acostado: true,
  estaciones: LUGARES.map((i) => [104 + i * 198, i % 2 ? 268 : 172]),
  reposos: LUGARES.map((i) => [0, i % 2 ? -74 : 74]),
};

/** En vertical cada unidad es 1/16 rem, para que crezca con la letra. Abajo queda sitio para el sello. */
export const PLANO_ALTO: Plano = {
  ancho: 128,
  alto: 744,
  radio: 35,
  acostado: false,
  estaciones: LUGARES.map((i) => [i % 2 ? 84 : 44, 56 + i * 117]),
  reposos: LUGARES.map((i) => [i % 2 ? -46 : 46, 22]),
};

type Curva = readonly [Punto, Punto, Punto, Punto];

function curvar({ estaciones, acostado }: Plano, tramo: number): Curva {
  const a = estaciones[tramo];
  const b = estaciones[tramo + 1];
  const medio = acostado ? (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2;
  return acostado ? [a, [medio, a[1]], [medio, b[1]], b] : [a, [a[0], medio], [b[0], medio], b];
}

/** El riel entre una estación y la siguiente. */
export function trazarTramo(plano: Plano, tramo: number): string {
  const [a, b, c, d] = curvar(plano, tramo);
  return `M${a.join(' ')}C${b.join(' ')} ${c.join(' ')} ${d.join(' ')}`;
}

/** Un punto del tramo; t va de 0 a 1. */
export function ubicar(plano: Plano, tramo: number, t: number): Punto {
  const curva = curvar(plano, tramo);
  const s = 1 - t;
  const pesos = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  const sumar = (eje: 0 | 1) => curva.reduce((total, punto, i) => total + punto[eje] * pesos[i], 0);
  return [sumar(0), sumar(1)];
}

export interface Cuadro {
  x: number;
  y: number;
  giro: number;
}

const CUADROS_POR_TRAMO = 14;

export function reposar(plano: Plano, estacion: number): Cuadro {
  const [x, y] = plano.estaciones[estacion];
  const [dx, dy] = plano.reposos[estacion];
  return { x: x + dx, y: y + dy, giro: estacion % 2 ? 5 : -5 };
}

/** El viaje del boleto: despega de una estación, corre sobre el riel y se estaciona en la otra. */
export function trazarViaje(plano: Plano, desde: number, hasta: number): Cuadro[] {
  const sentido = Math.sign(hasta - desde);
  const cuadros = [reposar(plano, desde)];
  for (let actual = desde; actual !== hasta; actual += sentido) {
    const tramo = Math.min(actual, actual + sentido);
    for (let i = 1; i < CUADROS_POR_TRAMO; i++) {
      const avance = i / CUADROS_POR_TRAMO;
      const t = sentido > 0 ? avance : 1 - avance;
      const [x, y] = ubicar(plano, tramo, t);
      // Se separa del riel solo cerca de donde sale y de donde llega.
      const orilla = Math.max(0, Math.abs(t - 0.5) * 2 - 0.45) / 0.55;
      const [dx, dy] = plano.reposos[t < 0.5 ? tramo : tramo + 1];
      const parada = t < 0.5 ? tramo : tramo + 1;
      const seDetiene = parada === desde || parada === hasta;
      const aparte = seDetiene ? orilla * orilla : 0;
      const [ax, ay] = ubicar(plano, tramo, Math.max(0, t - 0.04));
      const [bx, by] = ubicar(plano, tramo, Math.min(1, t + 0.04));
      const pendiente = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      cuadros.push({
        x: x + dx * aparte,
        y: y + dy * aparte,
        giro: plano.acostado ? pendiente * 0.55 : (pendiente - 90) * 0.35,
      });
    }
    if (actual + sentido !== hasta) {
      const [x, y] = plano.estaciones[actual + sentido];
      cuadros.push({ x, y, giro: 0 });
    }
  }
  return [...cuadros, reposar(plano, hasta)];
}
