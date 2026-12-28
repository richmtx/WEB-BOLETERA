import { Component, input } from '@angular/core';
import { Dibujo } from './diseno-cartel';

/** Imprime las tres pasadas de tinta de un cartel. Es decorativa. */
@Component({
  selector: 'app-ilustracion',
  host: { 'aria-hidden': 'true', '[style.--fondo]': "'var(--tinta-' + dibujo().fondo + ')'" },
  template: `
    @for (capa of dibujo().capas; track $index) {
      <svg
        viewBox="0 0 400 600"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
        [class.opaca]="capa.opaca"
        [attr.data-capa]="$index"
      >
        @for (forma of capa.formas; track $index) {
          <path
            [attr.d]="forma.d"
            [style.fill]="forma.trazo ? 'none' : 'var(--tinta-' + forma.tinta + ')'"
            [style.stroke]="forma.trazo ? 'var(--tinta-' + forma.tinta + ')' : null"
            [attr.stroke-width]="forma.trazo"
          />
        }
      </svg>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      overflow: hidden;
      isolation: isolate;
      background: var(--fondo);
    }
    svg {
      position: absolute;
      inset: -14px;
      width: calc(100% + 28px);
      height: calc(100% + 28px);
      mix-blend-mode: multiply;
      fill-rule: evenodd;
    }
    svg.opaca {
      mix-blend-mode: normal;
    }
    :host::after {
      content: '';
      position: absolute;
      inset: 0;
      background: url('/texturas/desgaste.svg');
    }
  `,
})
export class Ilustracion {
  readonly dibujo = input.required<Dibujo>();
}
