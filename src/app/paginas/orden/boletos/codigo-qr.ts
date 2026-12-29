import { Component, computed, input } from '@angular/core';
import { encode } from 'uqr';

/** Módulos blancos alrededor: el mínimo que pide el estándar para poder leerlo. */
export const MARGEN_QR = 4;

/** Cuadrícula del QR, sin margen: true es negro. Contiene el texto tal cual, sin nada más. */
export function calcularQr(texto: string): boolean[][] {
  return encode(texto, { ecc: 'M', border: 0 }).data;
}

/** Atributo "d" con los módulos negros, ya corridos por el margen. */
export function trazarQr(modulos: readonly boolean[][]): string {
  let d = '';
  modulos.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      if (!fila[x]) continue;
      const inicio = x;
      while (fila[x + 1]) x++;
      const ancho = x - inicio + 1;
      d += `M${inicio + MARGEN_QR} ${y + MARGEN_QR}h${ancho}v1h${-ancho}z`;
    }
  });
  return d;
}

@Component({
  selector: 'app-codigo-qr',
  template: `
    <svg [attr.viewBox]="'0 0 ' + lado() + ' ' + lado()" role="img" [attr.aria-label]="etiqueta()">
      <rect width="100%" height="100%" fill="#fff" />
      <path [attr.d]="trazo()" fill="#000" />
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
    }
    svg {
      width: 100%;
      shape-rendering: crispEdges;
    }
  `,
})
export class CodigoQr {
  readonly texto = input.required<string>();
  readonly etiqueta = input.required<string>();

  private readonly modulos = computed(() => calcularQr(this.texto()));
  protected readonly lado = computed(() => this.modulos().length + MARGEN_QR * 2);
  protected readonly trazo = computed(() => trazarQr(this.modulos()));
}
