import { Component, computed, input } from '@angular/core';
import { Evento } from '../modelos/evento';
import { formatearFecha } from '../utilidades/fecha';
import { apilarBoletos } from './boleto';
import { disenarCartel } from './diseno-cartel';
import { Estampa } from './estampa';
import { componerTitular, separarNombre } from './titular';

/** Boletos que caen uno sobre otro. Es decorativa: la cantidad se dice en texto aparte. */
@Component({
  selector: 'app-pila-boletos',
  imports: [Estampa],
  host: {
    'aria-hidden': 'true',
    'data-viaje': 'pila',
    '[class.quieta]': 'quieta()',
    '[style.--total]': 'cantidad()',
  },
  styleUrl: './pila-boletos.scss',
  template: `
    @for (boleto of boletos(); track $index) {
      <div
        class="boleto"
        animate.leave="fuera"
        [style.--i]="$index"
        [style.--x.px]="boleto.x"
        [style.--giro.deg]="boleto.giro"
        [style.--letra]="'var(--tinta-' + boleto.letra + ')'"
      >
        <svg viewBox="0 0 300 120" focusable="false">
          <path class="papel" [style.fill]="'var(--tinta-' + boleto.tinta + ')'" [attr.d]="contorno" />
          <path class="corte" d="M226 16V104" />
        </svg>
        <span class="nombre">
          @for (linea of nombre(); track $index) {
            <span [class.acento]="linea.acento" [style.--t]="linea.tamano">{{ linea.texto }}</span>
          }
        </span>
        <span class="talon"><b>{{ fecha().dia }}</b>{{ fecha().mes }}</span>
      </div>
    }
    @for (marca of sellos(); track marca.texto) {
      <app-estampa class="sello" [texto]="marca.texto" [quieta]="selloQuieto()" />
    }
  `,
})
export class PilaBoletos {
  readonly evento = input.required<Evento>();
  readonly cantidad = input.required<number>();
  readonly sello = input('');
  /** Los boletos ya estaban ahí: no vuelven a caer */
  readonly quieta = input(false);
  readonly selloQuieto = input(false);

  /** Boleto troquelado: mordidas a los lados y muescas donde se corta el talón */
  protected readonly contorno = [
    'M4 4H216a10 10 0 0 0 20 0H296',
    ...Array.from({ length: 5 }, () => 'v5.600a8.400 8.400 0 0 0 0 16.800'),
    'V116H236a10 10 0 0 0 -20 0H4',
    ...Array.from({ length: 5 }, () => 'v-5.600a8.400 8.400 0 0 0 0 -16.800'),
    'Z',
  ].join('');

  protected readonly boletos = computed(() =>
    apilarBoletos(this.evento(), disenarCartel(this.evento()), this.cantidad()),
  );
  protected readonly nombre = computed(() =>
    componerTitular(separarNombre(this.evento().nombre).principal, { alto: 36, maximo: 30, minimo: 9 }),
  );
  protected readonly fecha = computed(() => formatearFecha(this.evento().fecha));
  protected readonly sellos = computed(() => (this.sello() ? [{ texto: this.sello() }] : []));
}
