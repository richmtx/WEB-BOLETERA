/** Azar repetible: la misma semilla produce siempre la misma secuencia. */
export interface Azar {
  entre(minimo: number, maximo: number): number;
  entero(minimo: number, maximo: number): number;
  elegir<T>(opciones: readonly T[]): T;
}

export function crearAzar(semilla: number): Azar {
  // Mulberry32, con la semilla revuelta para que ids vecinos no se parezcan.
  let estado = Math.imul(semilla ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  const siguiente = () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entre = (minimo: number, maximo: number) => minimo + siguiente() * (maximo - minimo);
  const entero = (minimo: number, maximo: number) => Math.floor(entre(minimo, maximo + 1));
  return { entre, entero, elegir: (opciones) => opciones[entero(0, opciones.length - 1)] };
}
