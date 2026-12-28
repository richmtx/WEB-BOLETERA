import { Component, computed, input } from '@angular/core';

export type Disponibilidad = 'disponible' | 'ultimos' | 'agotado';

export function calcularDisponibilidad(boletos: number): Disponibilidad {
  if (boletos <= 0) return 'agotado';
  return boletos <= 10 ? 'ultimos' : 'disponible';
}

/** Sello de goma: "Últimos lugares" o "Agotado". */
@Component({
  selector: 'app-sello',
  host: { '[class]': 'disponibilidad()' },
  template: `
    @if (disponibilidad() === 'ultimos') {
      <span>Últimos <b>lugares</b></span>
    } @else if (disponibilidad() === 'agotado') {
      <span>Agotado</span>
    }
  `,
  styles: `
    :host(.disponible) {
      display: none;
    }
    span {
      display: block;
      padding: 0.35em 0.5em 0.3em;
      font: 400 2rem / 0.9 var(--letra-cartel);
      text-transform: uppercase;
      text-align: center;
    }
    :host(.ultimos) span {
      display: grid;
      place-content: center;
      width: 7.2rem;
      aspect-ratio: 1;
      padding: 0;
      border-radius: 50%;
      color: var(--tinta-negro);
      background: var(--tinta-amarillo);
      box-shadow: inset 0 0 0 5px var(--tinta-amarillo), inset 0 0 0 8px var(--tinta-negro);
      font-size: 1.9rem;
      transform: rotate(-13deg);
    }
    b {
      font-weight: inherit;
    }
    :host(.agotado) span {
      padding: 0.16em 0.4em 0.12em;
      color: var(--tinta-papel);
      background: var(--tinta-negro);
      outline: 3px solid var(--tinta-papel);
      outline-offset: -8px;
      font-size: clamp(3.4rem, 23cqi, 6.4rem);
      transform: rotate(-9deg);
    }
  `,
})
export class Sello {
  readonly boletos = input.required<number>();
  protected readonly disponibilidad = computed(() => calcularDisponibilidad(this.boletos()));
}
