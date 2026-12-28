import { Component, computed, input } from '@angular/core';
import { componerTitular, separarNombre } from './titular';

/** Nombre del evento en líneas que llenan el ancho. Es texto real y seleccionable. */
@Component({
  selector: 'app-titular-cartel',
  template: `
    <span class="principal">
      @for (linea of principal(); track $index) {
        <span class="linea" [class.acento]="linea.acento" [style.--t]="linea.tamano">{{ linea.texto }} </span>
      }
    </span>
    @if (partes().secundario) {
      <span class="solo-lectores">: </span>
      <span class="secundario">
        @for (linea of secundario(); track $index) {
          <span class="linea" [class.acento]="linea.acento" [style.--t]="linea.tamano">{{ linea.texto }} </span>
        }
      </span>
    }
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
      font-family: var(--letra-cartel);
      font-weight: 400;
      text-transform: uppercase;
    }
    .principal,
    .secundario,
    .linea {
      display: block;
    }
    .linea {
      font-size: calc(var(--t) * 1cqi);
      line-height: 0.85;
      overflow-wrap: anywhere;
    }
    .acento {
      padding-top: 0.15em;
    }
    .secundario {
      margin-top: var(--espacio-3);
      padding-top: var(--espacio-2);
      border-top: 3px solid;
    }
  `,
})
export class TitularCartel {
  readonly nombre = input.required<string>();

  protected readonly partes = computed(() => separarNombre(this.nombre()));
  protected readonly principal = computed(() =>
    componerTitular(this.partes().principal, { alto: this.partes().secundario ? 54 : 66, maximo: 46, minimo: 9 }),
  );
  protected readonly secundario = computed(() =>
    componerTitular(this.partes().secundario, { alto: 13, maximo: 17, minimo: 9 }),
  );
}
