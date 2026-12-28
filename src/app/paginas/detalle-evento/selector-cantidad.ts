import { Component, computed, input, output } from '@angular/core';
import { contarBoletos } from '../../utilidades/cantidad';

/** Botones de + y − con la cantidad en grande. */
@Component({
  selector: 'app-selector-cantidad',
  host: { role: 'group', 'aria-label': 'Cantidad de boletos' },
  template: `
    <button
      type="button"
      aria-label="Quitar un boleto"
      [attr.aria-disabled]="!puedeQuitar()"
      (click)="puedeQuitar() && cambia.emit(-1)"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.500h18v5H3Z" /></svg>
    </button>
    <output>
      <span aria-hidden="true">{{ cantidad() }}</span>
      <span class="solo-lectores">{{ texto() }}</span>
    </output>
    <button
      type="button"
      aria-label="Agregar un boleto"
      [attr.aria-disabled]="!puedeAgregar()"
      (click)="puedeAgregar() && cambia.emit(1)"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 3h5v6.500H21v5h-6.500V21h-5v-6.500H3v-5h6.500Z" /></svg>
    </button>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 3.5rem minmax(4.5rem, 7rem) 3.5rem;
      align-items: center;
    }
    button {
      display: grid;
      place-items: center;
      width: 3.5rem;
      height: 3.5rem;
      padding: 0;
      border: 0;
      border-radius: 0;
      color: var(--panel);
      background: var(--letra);
      cursor: pointer;
      touch-action: manipulation;
      transition: transform var(--tiempo-toque) var(--curva-salida);
    }
    button:active {
      transform: scale(0.92);
    }
    button[aria-disabled='true'] {
      color: var(--letra);
      background: transparent;
      box-shadow: inset 0 0 0 3px;
      opacity: 0.5;
      cursor: not-allowed;
      transform: none;
    }
    svg {
      width: 1.75rem;
      fill: currentColor;
    }
    output {
      font: 400 6.5rem / 0.82 var(--letra-cartel);
      text-align: center;
    }
    @media (prefers-reduced-motion: reduce) {
      button:active {
        transform: none;
      }
    }
  `,
})
export class SelectorCantidad {
  readonly cantidad = input.required<number>();
  readonly limite = input.required<number>();
  readonly bloqueado = input(false);
  /** Pide sumar o restar; así dos toques muy seguidos cuentan los dos */
  readonly cambia = output<1 | -1>();

  protected readonly puedeQuitar = computed(() => !this.bloqueado() && this.cantidad() > 1);
  protected readonly puedeAgregar = computed(
    () => !this.bloqueado() && this.cantidad() < this.limite(),
  );
  protected readonly texto = computed(() => contarBoletos(this.cantidad()));
}
