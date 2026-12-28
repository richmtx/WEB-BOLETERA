/**
 * Decide qué carteles van en formato ancho (dos columnas) para que la pared
 * quede sin huecos, sea cual sea la cantidad de carteles.
 */
export function elegirAnchos(cantidad: number, columnas: number): boolean[] {
  if (cantidad <= 0) return [];
  if (columnas < 2) return Array(cantidad).fill(false);
  if (cantidad === 1) return [true];

  const filas = Math.ceil(cantidad / columnas);
  const anchosPorFila: number[] = Array(filas).fill(0);
  const maximoPorFila = Math.floor(columnas / 2);
  let faltan = filas * columnas - cantidad;
  for (let vuelta = 0; vuelta < maximoPorFila; vuelta++) {
    for (let fila = filas - 1; fila >= 0 && faltan > 0; fila--, faltan--) {
      anchosPorFila[fila]++;
    }
  }
  // Las filas con carteles anchos van primero: es lo que se ve al entrar.
  anchosPorFila.reverse();

  return anchosPorFila
    .flatMap((anchos, fila) => {
      const lugares = columnas - anchos;
      return Array.from({ length: lugares }, (_, i) =>
        fila % 2 === 0 ? i < anchos : i >= lugares - anchos,
      );
    })
    .slice(0, cantidad);
}
