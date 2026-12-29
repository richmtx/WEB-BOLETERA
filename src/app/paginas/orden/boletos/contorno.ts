export interface MedidasBoleto {
  ancho: number;
  alto: number;
  /** Dónde va el troquel del talón: a lo ancho si es horizontal, a lo alto si es vertical */
  corte: number;
  /** Espacio para que la línea del contorno no se recorte */
  orilla: number;
  /** Radio de las mordidas de los lados cortos */
  mordida: number;
  mordidas: number;
  /** Radio de las muescas del talón */
  muesca: number;
}

export const BOLETO_VERTICAL: MedidasBoleto = {
  ancho: 360,
  alto: 612,
  corte: 494,
  orilla: 3,
  mordida: 8.5,
  mordidas: 11,
  muesca: 12,
};

export const BOLETO_HORIZONTAL: MedidasBoleto = {
  ancho: 1000,
  alto: 480,
  corte: 786,
  orilla: 4,
  mordida: 15,
  mordidas: 8,
  muesca: 20,
};

/** Boleto troquelado, con el mismo corte que los de la pila de compra. */
export function trazarContorno(medidas: MedidasBoleto): string {
  const { ancho, alto, corte, orilla, mordida, mordidas, muesca } = medidas;
  const horizontal = ancho > alto;
  const corto = (horizontal ? alto : ancho) - orilla * 2;
  const recto = (corto / mordidas - mordida * 2) / 2;
  const eje = horizontal ? 'v' : 'h';
  /** Un lado corto lleno de mordidas; el sentido dice hacia dónde avanza */
  const orla = (sentido: 1 | -1) => {
    const vuelta = mordida * 2 * sentido;
    const fin = horizontal ? `0 ${vuelta}` : `${vuelta} 0`;
    return `${eje}${recto * sentido}a${mordida} ${mordida} 0 0 0 ${fin}${eje}${recto * sentido}`.repeat(mordidas);
  };
  const arco = `a${muesca} ${muesca} 0 0 0`;
  return horizontal
    ? [
        `M${orilla} ${orilla}H${corte - muesca}${arco} ${muesca * 2} 0H${ancho - orilla}`,
        orla(1),
        `H${corte + muesca}${arco} ${-muesca * 2} 0H${orilla}`,
        orla(-1),
        'Z',
      ].join('')
    : [
        `M${orilla} ${orilla}`,
        orla(1),
        `V${corte - muesca}${arco} 0 ${muesca * 2}V${alto - orilla}`,
        orla(-1),
        `V${corte + muesca}${arco} 0 ${-muesca * 2}Z`,
      ].join('');
}
