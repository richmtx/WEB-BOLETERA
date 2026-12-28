/** Herramientas de dibujo: todas devuelven el atributo "d" de un <path>. */
export type Punto = readonly [x: number, y: number];

const n = (valor: number) => Math.round(valor * 10) / 10;

export function poligono(puntos: readonly Punto[]): string {
  return `M${puntos.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
}

export function rectangulo(x: number, y: number, ancho: number, alto: number): string {
  return `M${n(x)} ${n(y)}h${n(ancho)}v${n(alto)}h${n(-ancho)}Z`;
}

export function circulo(cx: number, cy: number, r: number): string {
  return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
}

export function polar(cx: number, cy: number, radio: number, angulo: number): Punto {
  return [cx + Math.cos(angulo) * radio, cy + Math.sin(angulo) * radio];
}

/** Gira y escala puntos dibujados alrededor del origen y los lleva a (cx, cy). */
export function colocar(
  puntos: readonly Punto[],
  cx: number,
  cy: number,
  angulo = 0,
  escala = 1,
): Punto[] {
  const cos = Math.cos(angulo) * escala;
  const sen = Math.sin(angulo) * escala;
  return puntos.map(([x, y]) => [cx + x * cos - y * sen, cy + x * sen + y * cos]);
}

export function estrella(
  cx: number,
  cy: number,
  puntas: number,
  exterior: number,
  interior: number,
  giro = 0,
): string {
  const puntos = Array.from({ length: puntas * 2 }, (_, i) =>
    polar(cx, cy, i % 2 ? interior : exterior, giro + (i * Math.PI) / puntas),
  );
  return poligono(puntos);
}

/** Franjas que salen de un centro, como un estallido. */
export function estallido(
  cx: number,
  cy: number,
  rayos: number,
  interior: number,
  exterior: (i: number) => number,
  grosor: number,
  giro = 0,
): string {
  const paso = (Math.PI * 2) / rayos;
  let d = '';
  for (let i = 0; i < rayos; i++) {
    const angulo = giro + i * paso;
    const medio = (paso * grosor) / 2;
    const lejos = exterior(i);
    d += poligono([
      polar(cx, cy, interior, angulo - medio),
      polar(cx, cy, lejos, angulo - medio),
      polar(cx, cy, lejos, angulo + medio),
      polar(cx, cy, interior, angulo + medio),
    ]);
  }
  return d;
}

/** Trama de puntos de serigrafía; la densidad (0 a 1) decide el tamaño del punto. */
export function trama(
  caja: { x: number; y: number; ancho: number; alto: number },
  paso: number,
  densidad: (x: number, y: number) => number,
): string {
  let d = '';
  for (let fila = 0; fila * paso * 0.5 <= caja.alto; fila++) {
    const y = caja.y + fila * paso * 0.5;
    for (let x = caja.x + (fila % 2 ? paso / 2 : 0); x <= caja.x + caja.ancho; x += paso) {
      const cantidad = Math.min(1, densidad(x, y));
      if (cantidad > 0.04) d += circulo(x, y, paso * 0.4 * Math.sqrt(cantidad));
    }
  }
  return d;
}

/** Línea ondulada abierta, para trazos. */
export function onda(y: number, amplitud: number, largo: number, fase: number): string {
  let d = `M${n(-40 - fase)} ${n(y)}`;
  for (let x = -40 - fase, signo = 1; x < 460; x += largo / 2, signo *= -1) {
    d += `q${n(largo / 4)} ${n(amplitud * signo)} ${n(largo / 2)} 0`;
  }
  return d;
}

/** Franja que baja desde una línea ondulada hasta "fondo". */
export function mar(y: number, amplitud: number, largo: number, fase: number, fondo: number): string {
  return `${onda(y, amplitud, largo, fase)}V${n(fondo)}H${n(-40 - fase)}Z`;
}

/** Hoja con nervadura calada, que nace en (x, y). */
export function hoja(x: number, y: number, largo: number, ancho: number, angulo: number): string {
  const p = (px: number, py: number) => {
    const [[a, b]] = colocar([[px, py]], x, y, angulo);
    return `${n(a)} ${n(b)}`;
  };
  return (
    `M${p(0, 0)}C${p(largo * 0.3, -ancho)} ${p(largo * 0.75, -ancho)} ${p(largo, 0)}` +
    `C${p(largo * 0.75, ancho)} ${p(largo * 0.3, ancho)} ${p(0, 0)}Z` +
    `M${p(largo * 0.12, 0)}L${p(largo * 0.5, -ancho * 0.06)}L${p(largo * 0.86, 0)}L${p(largo * 0.5, ancho * 0.06)}Z`
  );
}
