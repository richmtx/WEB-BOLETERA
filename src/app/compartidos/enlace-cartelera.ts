import { Component, inject } from '@angular/core';
import { ViajeCartel } from './viaje-cartel';

/** Regreso a la cartelera con los filtros que tenía. */
@Component({
  selector: 'app-enlace-cartelera',
  template: `<a class="boton" [href]="viaje.urlCartelera()" (click)="volver($event)">Volver a la cartelera</a>`,
  styles: `
    :host {
      /* Encima de las letras gigantes, cuya caja sobresale de su línea */
      position: relative;
      z-index: 1;
      justify-self: start;
    }
  `,
})
export class EnlaceCartelera {
  protected readonly viaje = inject(ViajeCartel);

  protected volver(evento: MouseEvent): void {
    // Ctrl, Shift o el botón central abren otra pestaña, como en cualquier enlace.
    if (evento.button || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    this.viaje.volverACartelera();
  }
}
