export const MAXIMO_POR_ORDEN = 10;

/** Cuántos boletos se pueden elegir: hasta 10, o los que queden. */
export function calcularLimite(disponibles: number): number {
  return Math.max(0, Math.min(MAXIMO_POR_ORDEN, disponibles));
}

/** Mantiene la cantidad entre 1 y el límite. */
export function ajustarCantidad(cantidad: number, disponibles: number): number {
  return Math.max(1, Math.min(cantidad, calcularLimite(disponibles)));
}

export function calcularTotal(precioCentavos: number, cantidad: number): number {
  return precioCentavos * cantidad;
}

export function contarBoletos(cantidad: number): string {
  return cantidad === 1 ? '1 boleto' : `${cantidad} boletos`;
}
