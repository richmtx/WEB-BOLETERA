import { Component, input } from '@angular/core';
import { Tinta } from '../../../cartel/diseno-cartel';
import { estallido } from '../../../cartel/trazos';

/** Rayos del reflector sobre un lienzo de 1600 × 1000. También los usa el PNG. */
export function trazarRayos(x: number, y: number, largo: number): string {
  return estallido(x, y, 22, 0, () => largo, 0.5, 0.07);
}

/** La sala a oscuras: rayos y trama en la tinta del evento. Es decorativo. */
@Component({
  selector: 'app-fondo-escenario',
  host: { 'aria-hidden': 'true', '[style.--luz]': "'var(--tinta-' + tinta() + ')'" },
  template: `
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" focusable="false">
      <path [attr.d]="rayos" />
    </svg>
    <div class="trama"></div>
  `,
  styles: `
    :host,
    svg,
    .trama {
      position: absolute;
      inset: 0;
    }
    svg {
      width: 100%;
      height: 100%;
      fill: color-mix(in srgb, var(--tinta-negro), var(--luz) 34%);
      mask-image: radial-gradient(ellipse 75% 85% at 50% 50%, #000 30%, transparent 100%);
    }
    .trama {
      background: radial-gradient(circle, var(--luz) 32%, transparent 36%) center / 0.9rem 0.9rem;
      mask-image: radial-gradient(ellipse 58% 62% at 50% 52%, rgb(0 0 0 / 0.75) 20%, transparent 100%);
    }
    :host::after {
      content: '';
      position: absolute;
      inset: 0;
      background: url('/texturas/desgaste.svg');
      opacity: 0.16;
    }
  `,
})
export class FondoEscenario {
  readonly tinta = input.required<Tinta>();
  protected readonly rayos = trazarRayos(800, 500, 1300);
}
