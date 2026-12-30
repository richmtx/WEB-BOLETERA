import { Azar } from '../azar';
import type { Dibujo, Forma, Tinta } from '../diseno-cartel';
import { circulo, poligono, Punto, rectangulo } from '../trazos';

const LADO = 100;

/** Símbolos de código dentro de una celda de 100 × 100. */
const SIMBOLOS: readonly ((x: number, y: number) => string)[] = [
  (x, y) => `M${x + 62} ${y + 18}h-8q-12 0 -12 12v10q0 10 -12 10q12 0 12 10v10q0 12 12 12h8`,
  (x, y) => `M${x + 38} ${y + 18}h8q12 0 12 12v10q0 10 12 10q-12 0 -12 10v10q0 12 -12 12h-8`,
  (x, y) => `M${x + 66} ${y + 22}L${x + 32} ${y + 50}L${x + 66} ${y + 78}`,
  (x, y) => `M${x + 34} ${y + 22}L${x + 68} ${y + 50}L${x + 34} ${y + 78}`,
  (x, y) => `M${x + 64} ${y + 18}L${x + 36} ${y + 82}`,
  (x, y) => `M${x + 24} ${y + 40}h52M${x + 24} ${y + 60}h52`,
];

/** Módulos geométricos que llenan una celda. */
const MODULOS: readonly ((x: number, y: number) => string)[] = [
  (x, y) => rectangulo(x, y, LADO, LADO),
  (x, y) => `M${x} ${y}h${LADO}a${LADO} ${LADO} 0 0 1 ${-LADO} ${LADO}Z`,
  (x, y) => `M${x + LADO} ${y + LADO}h${-LADO}a${LADO} ${LADO} 0 0 1 ${LADO} ${-LADO}Z`,
  (x, y) => circulo(x + 50, y + 50, 50),
  (x, y) => poligono([[x, y], [x + LADO, y], [x, y + LADO]]),
  (x, y) => [0, 40, 80].map((dy) => rectangulo(x, y + dy, LADO, 20)).join(''),
];

/**
 * Inserción binaria: el orden sale solo de la semilla. Un sort() con comparador al azar depende
 * del navegador, y Chrome cambia de método después de varios dibujos. boletera-api usa la misma
 * función para el cartel del correo, así que las dos deben cambiar juntas.
 */
function barajar(lista: readonly number[], azar: Azar): number[] {
  const barajada: number[] = [];
  for (const elemento of lista) {
    let desde = 0;
    let hasta = barajada.length;
    while (desde < hasta) {
      const mitad = (desde + hasta) >> 1;
      if (azar.entre(-1, 1) < 0) hasta = mitad;
      else desde = mitad + 1;
    }
    barajada.splice(desde, 0, elemento);
  }
  return barajada;
}

/** Retícula y símbolos de código. */
export function dibujarConferencia(azar: Azar): Dibujo {
  const base: Forma[] = [];
  const encima: Forma[] = [];
  const simbolos: Forma[] = [];
  const baraja = barajar([0, 1, 2, 3, 4, 5], azar);
  let turno = 0;

  for (let fila = 0; fila < 6; fila++) {
    for (let columna = 0; columna < 4; columna++) {
      const x = columna * LADO;
      const y = fila * LADO;
      if ((fila + columna) % 2 === 0) {
        const tinta = azar.elegir<Tinta>(['turquesa', 'amarillo', 'rosa', 'amarillo']);
        base.push({ d: azar.elegir(MODULOS)(x, y), tinta });
        simbolos.push({ d: SIMBOLOS[baraja[turno++ % SIMBOLOS.length]](x, y), tinta: 'negro', trazo: 13 });
      } else {
        encima.push({ d: azar.elegir(MODULOS.slice(1))(x, y), tinta: azar.elegir<Tinta>(['azul', 'azul', 'bermellon']) });
      }
    }
  }

  return {
    fondo: 'papel',
    panel: 'azul',
    capas: [
      { opaca: false, formas: base },
      { opaca: false, formas: encima },
      { opaca: false, formas: simbolos },
    ],
    corte: Array.from({ length: 8 }, (_, i): Punto[] => {
      const hondura = [0, 1, 0.5, 1][(i + azar.entero(0, 3)) % 4];
      return [[i / 8, hondura], [(i + 1) / 8, hondura]];
    }).flat(),
  };
}
