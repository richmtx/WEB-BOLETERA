import { Component } from '@angular/core';

/** Tres puntos de trama que se imprimen por turnos mientras se espera. */
@Component({
  selector: 'app-esperando',
  host: { 'aria-hidden': 'true' },
  template: `<i></i><i></i><i></i>`,
  styles: `
    :host {
      display: flex;
      gap: clamp(0.75rem, 3vw, 1.5rem);
      padding-block: var(--espacio-4);
    }
    i {
      width: clamp(3.5rem, 12vw, 8rem);
      aspect-ratio: 1;
      border-radius: 50%;
      background: currentColor;
      animation: imprimir 600ms ease-in-out infinite alternate;
    }
    i:nth-child(2) {
      animation-delay: 200ms;
    }
    i:nth-child(3) {
      animation-delay: 400ms;
    }
    @keyframes imprimir {
      from {
        opacity: 0.25;
        transform: scale(0.35);
      }
    }
  `,
})
export class Esperando {}
