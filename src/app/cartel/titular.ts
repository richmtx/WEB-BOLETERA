/**
 * Compone un nombre como tipos de madera: lo parte en líneas y da a cada una
 * el tamaño que llena el ancho. Los anchos son los de League Gothic (milésimas de em).
 */
const ANCHOS: Record<string, number> = {
  ' ': 154, A: 389, B: 364, C: 358, D: 372, E: 327, F: 301, G: 363, H: 380, I: 188, J: 212,
  K: 375, L: 295, M: 484, N: 395, O: 358, P: 352, Q: 358, R: 357, S: 338, T: 332, U: 368,
  V: 362, W: 512, X: 374, Y: 358, Z: 316, '.': 157, ',': 151, ':': 177, ';': 177, '-': 217,
  "'": 151, '"': 260, '!': 177, '¡': 177, '1': 240, '(': 274, ')': 274, '&': 423, '+': 518, '#': 614,
};
const ANCHO_COMUN = 370;
/** Para símbolos y alfabetos que pueden caer en otra tipografía, más ancha. */
const ANCHO_DESCONOCIDO = 1000;
const ALTO_LINEA = 0.85;
const ALTO_ACENTO = 0.15;
const HOLGURA = 0.985;

export interface LineaTitular {
  texto: string;
  /** Tamaño de letra como porcentaje del ancho disponible (unidad cqi) */
  tamano: number;
  /** Lleva acento o tilde arriba y necesita más aire */
  acento: boolean;
}

export interface OpcionesTitular {
  /** Alto buscado, como porcentaje del ancho */
  alto: number;
  /** Tamaño de letra máximo, como porcentaje del ancho */
  maximo: number;
  /** Por debajo de este tamaño se prefiere usar más líneas */
  minimo: number;
}

export function medirTexto(texto: string): number {
  let ancho = 0;
  for (const letra of texto.toUpperCase()) {
    const base = letra.normalize('NFD')[0];
    ancho += ANCHOS[base] ?? (/[0-9?¿$/–]/.test(base) ? ANCHO_COMUN : ANCHO_DESCONOCIDO);
  }
  return ancho / 1000;
}

export function componerTitular(nombre: string, opciones: OpcionesTitular): LineaTitular[] {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  let mejor: LineaTitular[] = [];
  let mejorDiferencia = Infinity;
  for (let cantidad = 1; cantidad <= Math.min(palabras.length, 9); cantidad++) {
    const lineas = repartir(palabras, cantidad).map((texto) => crearLinea(texto, opciones.maximo));
    const diferencia = Math.abs(medirAlto(lineas) - opciones.alto) +
      lineas.reduce((suma, linea) => suma + Math.max(0, opciones.minimo - linea.tamano) * 100, 0);
    if (diferencia < mejorDiferencia) {
      mejor = lineas;
      mejorDiferencia = diferencia;
    }
  }
  return mejor;
}

/** Separa "Artista: Gira" en dos partes, para darles distinta jerarquía. */
export function separarNombre(nombre: string): { principal: string; secundario: string } {
  const corte = nombre.indexOf(':');
  const principal = nombre.slice(0, corte).trim();
  const secundario = nombre.slice(corte + 1).trim();
  return corte > 0 && principal && secundario
    ? { principal, secundario }
    : { principal: nombre.trim(), secundario: '' };
}

function crearLinea(texto: string, maximo: number): LineaTitular {
  const tamano = Math.min(maximo, (100 * HOLGURA) / medirTexto(texto));
  return {
    texto,
    tamano: Math.floor(tamano * 100) / 100,
    acento: /[ÁÉÍÓÚÜÑ]/.test(texto.toUpperCase().normalize('NFC')),
  };
}

function medirAlto(lineas: readonly LineaTitular[]): number {
  return lineas.reduce(
    (alto, linea) => alto + linea.tamano * (ALTO_LINEA + (linea.acento ? ALTO_ACENTO : 0)),
    0,
  );
}

/** Reparte las palabras en N líneas buscando que la más larga sea lo más corta posible. */
function repartir(palabras: readonly string[], cantidad: number): string[] {
  const total = palabras.length;
  const costo = (desde: number, hasta: number) => medirTexto(palabras.slice(desde, hasta).join(' ')) ** 2;
  const mejor: number[][] = [Array(total + 1).fill(Infinity)];
  const corte: number[][] = [[]];
  mejor[0][0] = 0;
  for (let linea = 1; linea <= cantidad; linea++) {
    mejor[linea] = Array(total + 1).fill(Infinity);
    corte[linea] = [];
    for (let hasta = linea; hasta <= total; hasta++) {
      for (let desde = linea - 1; desde < hasta; desde++) {
        const valor = mejor[linea - 1][desde] + costo(desde, hasta);
        if (valor < mejor[linea][hasta]) {
          mejor[linea][hasta] = valor;
          corte[linea][hasta] = desde;
        }
      }
    }
  }
  const lineas: string[] = [];
  for (let linea = cantidad, hasta = total; linea > 0; linea--) {
    const desde = corte[linea][hasta];
    lineas.unshift(palabras.slice(desde, hasta).join(' '));
    hasta = desde;
  }
  return lineas;
}
