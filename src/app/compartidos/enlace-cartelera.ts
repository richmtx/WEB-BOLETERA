import { Component, inject, input } from '@angular/core';
import { ViajeCartel } from './viaje-cartel';

/** Regreso a la cartelera con los filtros que tenía. */
@Component({
  selector: 'app-enlace-cartelera',
  template: `
    @if (corto()) {
      <a class="corto" aria-label="Volver a la cartelera" [href]="viaje.urlCartelera()" (click)="volver($event)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4L3 12L11 20M3 12H21" /></svg>
        <span>Cartelera</span>
      </a>
    } @else {
      <a class="boton" [href]="viaje.urlCartelera()" (click)="volver($event)">Volver a la cartelera</a>
    }
  `,
  styles: `
    :host {
      /* Encima de las letras gigantes, cuya caja sobresale de su línea */
      position: relative;
      z-index: 1;
      justify-self: start;
    }
    .corto {
      display: inline-flex;
      align-items: center;
      gap: var(--espacio-2);
      min-width: 2.75rem;
      min-height: 2.75rem;
      padding: 0 var(--espacio-2);
      color: inherit;
      font: 400 0.9375rem / 1.2 var(--letra-datos);
      text-underline-offset: 0.25em;
    }
    svg {
      width: 1.5rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.6;
    }
    @media (max-width: 43.99rem) {
      span {
        display: none;
      }
    }
  `,
})
export class EnlaceCartelera {
  /** Solo una flecha, para no quitarle lugar al escenario */
  readonly corto = input(false);

  protected readonly viaje = inject(ViajeCartel);

  protected volver(evento: MouseEvent): void {
    // Ctrl, Shift o el botón central abren otra pestaña, como en cualquier enlace.
    if (evento.button || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    this.viaje.volverACartelera();
  }
}
