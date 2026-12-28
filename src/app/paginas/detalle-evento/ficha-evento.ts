import { Component, computed, input } from '@angular/core';
import { Evento } from '../../modelos/evento';
import { formatearFecha } from '../../utilidades/fecha';
import { obtenerCiudad, obtenerRecinto } from '../../utilidades/lugar';
import { formatearPrecio } from '../../utilidades/precio';

/** Descripción y datos del evento, como el pie de imprenta de un cartel. */
@Component({
  selector: 'app-ficha-evento',
  template: `
    <p>{{ evento().descripcion }}</p>
    <dl>
      <div>
        <dt>Fecha</dt>
        <dd>{{ fecha().larga }}</dd>
      </div>
      <div>
        <dt>Hora</dt>
        <dd>{{ fecha().hora }}</dd>
      </div>
      <div>
        <dt>Recinto</dt>
        <dd>{{ recinto() }}</dd>
      </div>
      @if (ciudad()) {
        <div>
          <dt>Ciudad</dt>
          <dd>{{ ciudad() }}</dd>
        </div>
      }
      <div>
        <dt>Precio por boleto</dt>
        <dd class="cifra">{{ precio() }} <small>MXN</small></dd>
      </div>
      <div>
        <dt>Disponibles</dt>
        <dd class="cifra">{{ disponibles() }}</dd>
      </div>
    </dl>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--espacio-6);
      container-type: inline-size;
    }
    p {
      max-width: 52ch;
      font-size: var(--texto-medio);
      line-height: 1.45;
      overflow-wrap: anywhere;
    }
    dl {
      display: grid;
      margin: 0;
      border-bottom: 5px solid;
    }
    dl > div {
      min-width: 0;
      padding: var(--espacio-2) 0 var(--espacio-3);
      border-top: 5px solid;
    }
    dt {
      font-size: var(--texto-chico);
      font-weight: 700;
      font-stretch: 112%;
    }
    dd {
      margin: 0;
      font-size: var(--texto-medio);
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    dd::first-letter {
      text-transform: uppercase;
    }
    .cifra {
      font: 400 var(--texto-grande) / 1 var(--letra-cartel);
    }
    small {
      font: 700 var(--texto-chico) / 1 var(--letra-datos);
    }
    @container (min-width: 28rem) {
      dl {
        grid-template-columns: 3fr 2fr;
        column-gap: var(--espacio-6);
      }
    }
  `,
})
export class FichaEvento {
  readonly evento = input.required<Evento>();

  protected readonly fecha = computed(() => formatearFecha(this.evento().fecha));
  protected readonly recinto = computed(() => obtenerRecinto(this.evento().lugar));
  protected readonly ciudad = computed(() => obtenerCiudad(this.evento().lugar));
  protected readonly precio = computed(() => formatearPrecio(this.evento().precioCentavos));
  protected readonly disponibles = computed(() =>
    this.evento().boletosDisponibles.toLocaleString('es-MX'),
  );
}
