import { Component, input } from '@angular/core';

/** Mensaje a tamaño de cartel para errores y pantallas vacías. */
@Component({
  selector: 'app-aviso',
  template: `
    <h2>{{ titulo() }}</h2>
    <p>{{ texto() }}</p>
    <ng-content />
  `,
  styles: `
    :host {
      display: grid;
      justify-items: start;
      gap: var(--espacio-6);
      max-width: 60rem;
      padding: var(--espacio-8) var(--espacio-6) var(--espacio-12);
      color: var(--tinta-negro);
      background: var(--tinta-amarillo);
      clip-path: polygon(0 1.2rem, 38% 0, 40% 0.9rem, 100% 0.2rem, 99% 100%, 55% calc(100% - 1rem), 52% 100%, 0.6% calc(100% - 0.6rem));
    }
    h2 {
      font: 400 var(--texto-gigante) / 0.98 var(--letra-cartel);
      text-transform: uppercase;
      text-wrap: balance;
      overflow-wrap: anywhere;
    }
    p {
      max-width: 38ch;
      font-size: var(--texto-medio);
      line-height: 1.4;
    }
  `,
})
export class Aviso {
  readonly titulo = input.required<string>();
  readonly texto = input.required<string>();
}
