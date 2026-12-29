import { Component, computed, input, output } from '@angular/core';
import { FICHAS } from './contenido';
import { ClaveEstacion } from './recorrido';

/** La explicación de una estación: qué pasa, quién lo hace y qué problema evita. */
@Component({
  selector: 'app-ficha-estacion',
  template: `
    <div class="titulo">
      <h2>{{ ficha().nombre }}</h2>
      <p class="tecnologia">{{ ficha().tecnologia }}</p>
      <button type="button" (click)="cerrar.emit()">Cerrar</button>
    </div>
    <dl>
      <div>
        <dt>Qué pasa</dt>
        <dd>{{ ficha().pasa }}</dd>
      </div>
      <div>
        <dt>Quién lo hace</dt>
        <dd>{{ ficha().hace }}</dd>
      </div>
      <div>
        <dt>Qué evita</dt>
        <dd>{{ ficha().evita }}</dd>
      </div>
    </dl>
  `,
  styles: `
    :host {
      display: grid;
      align-content: start;
      gap: var(--espacio-3);
      min-width: 0;
      container-type: inline-size;
    }
    .titulo {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-2) var(--espacio-4);
    }
    h2 {
      font: 400 2.5rem / 0.95 var(--letra-cartel);
      text-transform: uppercase;
    }
    .tecnologia {
      padding: 0.15rem 0.5rem;
      color: var(--tinta-negro);
      background: var(--tinta-papel);
      font-weight: 700;
    }
    button {
      min-height: 2.75rem;
      margin-left: auto;
      padding: 0 var(--espacio-3);
      border: 0;
      color: inherit;
      background: none;
      font: 400 1rem / 1 var(--letra-datos);
      text-decoration: underline;
      text-underline-offset: 0.25em;
      cursor: pointer;
    }
    dl {
      display: grid;
      gap: var(--espacio-3) var(--espacio-8);
      margin: 0;
    }
    dt {
      color: var(--tinta-amarillo);
      font-weight: 700;
    }
    dd {
      margin: 0;
      line-height: 1.4;
    }
    @container (min-width: 38rem) {
      dl {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
  `,
})
export class FichaDeEstacion {
  readonly clave = input.required<ClaveEstacion>();
  readonly cerrar = output<void>();
  protected readonly ficha = computed(() => FICHAS[this.clave()]);
}
