import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, throwError } from 'rxjs';
import { TitularCartel } from '../../cartel/titular-cartel';
import { Aviso } from '../../compartidos/aviso';
import { ServicioEventos } from '../../servicios/servicio-eventos';

/** Página provisional: solo el nombre del evento y el regreso a la cartelera. */
@Component({
  selector: 'app-detalle-evento',
  imports: [Aviso, RouterLink, TitularCartel],
  template: `
    <a class="boton" routerLink="/">Volver a la cartelera</a>
    @if (evento.isLoading()) {
      <p role="status">Cargando evento…</p>
    } @else if (evento.error()) {
      <app-aviso role="alert" titulo="No pudimos abrirlo" texto="Revisa tu conexión y vuelve a intentarlo.">
        <button class="boton" type="button" (click)="evento.reload()">Reintentar</button>
      </app-aviso>
    } @else if (evento.value(); as datos) {
      <h1><app-titular-cartel [nombre]="datos.nombre" /></h1>
    } @else {
      <app-aviso titulo="Ese evento no existe" texto="Puede que lo hayan quitado o que el enlace esté mal escrito." />
    }
  `,
  styles: `
    :host {
      display: grid;
      justify-items: start;
      gap: var(--espacio-12);
      padding: var(--espacio-6) var(--margen-pagina) var(--espacio-16);
    }
    /* La caja de las letras gigantes sobresale de su línea: el botón va encima */
    .boton {
      position: relative;
      z-index: 1;
    }
    h1 {
      width: min(100%, 60rem);
      color: var(--tinta-azul);
    }
  `,
})
export class DetalleEvento {
  private readonly servicio = inject(ServicioEventos);

  /** Viene de la ruta /eventos/:id */
  readonly id = input.required<string>();

  protected readonly evento = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      this.servicio.obtener(id).pipe(
        catchError((error: unknown) => {
          const noExiste = error instanceof HttpErrorResponse && [400, 404].includes(error.status);
          return noExiste ? of(null) : throwError(() => error);
        }),
      ),
  });
}
