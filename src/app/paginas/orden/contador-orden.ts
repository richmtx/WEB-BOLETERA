import { Component, computed, input } from '@angular/core';
import { formatearRestante } from '../../utilidades/contador';

/** Minutos y segundos gigantes. No se anuncia cada segundo: de eso se encarga la página. */
@Component({
  selector: 'app-contador-orden',
  host: { role: 'timer', '[style.--cifras]': 'cifras().length' },
  template: `
    <span class="solo-lectores">Tiempo para pagar: {{ texto() }}</span>
    <span class="cifras" aria-hidden="true">
      @for (cifra of cifras(); track $index) {
        <span [class.puntos]="cifra === ':'">{{ cifra }}</span>
      }
    </span>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }
    .cifras {
      display: flex;
      /* Cada cifra mide 0.38em y los dos puntos 0.2em */
      font: 400 min(98cqi / ((var(--cifras) - 1) * 0.38 + 0.2), 62vh, 30rem) / 0.8 var(--letra-cartel);
      margin-left: -0.02em;
    }
    .cifras > span {
      width: 0.38em;
      text-align: center;
    }
    .cifras > .puntos {
      width: 0.2em;
      transform: translateY(-0.07em);
    }
  `,
})
export class ContadorOrden {
  /** Milisegundos que quedan */
  readonly restante = input.required<number>();

  protected readonly texto = computed(() => formatearRestante(this.restante()));
  protected readonly cifras = computed(() => [...this.texto()]);
}
