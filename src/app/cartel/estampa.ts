import { Component, input } from '@angular/core';

/** Sello de goma con un texto corto, igual al de "Agotado". */
@Component({
  selector: 'app-estampa',
  host: { '[class.quieta]': 'quieta()' },
  template: `<span>{{ texto() }}</span>`,
  styles: `
    :host {
      display: block;
      animation: estampar var(--tiempo-estampa) var(--curva-golpe) backwards;
    }
    :host(.quieta) {
      animation: none;
    }
    span {
      display: block;
      padding: 0.16em 0.4em 0.12em;
      color: var(--tinta-papel);
      background: var(--tinta-negro);
      outline: 3px solid var(--tinta-papel);
      outline-offset: -8px;
      font: 400 var(--tamano-estampa, clamp(3rem, 20cqi, 5rem)) / 0.9 var(--letra-cartel);
      text-transform: uppercase;
      white-space: nowrap;
      transform: rotate(-9deg);
    }
    @keyframes estampar {
      from {
        opacity: 0;
        transform: scale(2.1) rotate(7deg);
      }
    }
  `,
})
export class Estampa {
  readonly texto = input.required<string>();
  /** Ya estaba estampado: no repite el golpe */
  readonly quieta = input(false);
}
