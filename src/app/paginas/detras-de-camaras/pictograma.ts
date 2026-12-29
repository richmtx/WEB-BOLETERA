import { Component, computed, input } from '@angular/core';
import { ClaveEstacion } from './recorrido';

interface Dibujo {
  /** Manchas de papel */
  masa: string;
  /** Plancha negra */
  linea: string;
}

/** Sobre un lienzo de 100 × 100. */
const DIBUJOS: Record<ClaveEstacion | 'roto', Dibujo> = {
  apartado: {
    masa: 'M29 46H71V76H29Z',
    linea: 'M29 46H71V76H29ZM37 46V36a13 13 0 0 1 26 0V46M50 57V66',
  },
  pago: {
    masa: 'M21 33H79V69H21Z',
    linea: 'M21 33H79V69H21ZM21 44H79M29 59H45M63 59H71',
  },
  aviso: {
    masa: 'M30 64V47a20 20 0 0 1 40 0V64L76 70H24Z',
    linea: 'M30 64V47a20 20 0 0 1 40 0V64L76 70H24ZM44 77a6 6 0 0 0 12 0M50 27V22M80 34a24 24 0 0 1 4 14M20 34a24 24 0 0 0 -4 14',
  },
  cola: {
    masa: 'M18 33H34V57H18ZM42 33H58V57H42ZM66 33H82V57H66Z',
    linea: 'M18 33H34V57H18ZM42 33H58V57H42ZM66 33H82V57H66ZM22 71H76M68 63L77 71L68 79',
  },
  boletos: {
    masa: 'M24 35L70 26L77 58L31 67ZM21 44H73V74H21Z',
    linea: 'M27 44L25 36L70 26L77 58L73 60M21 44H73V54a5 5 0 0 0 0 10V74H21V64a5 5 0 0 0 0 -10ZM57 49V69',
  },
  correo: {
    masa: 'M22 32H78V70H22Z',
    linea: 'M22 32H78V70H22ZM22 34L50 55L78 34',
  },
  roto: {
    masa: 'M19 37L47 30L42 45L52 52L45 71L25 75ZM55 29L79 34L75 72L53 69L60 53L50 46Z',
    linea: 'M47 30L19 37L25 75L45 71L52 52L42 45ZM55 29L79 34L75 72L53 69L60 53L50 46ZM21 40L40 52M78 37L62 50',
  },
};

/** El dibujo de cada estación, con la misma línea gruesa del cartel. Es decorativo. */
@Component({
  selector: 'app-pictograma',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 100 100" focusable="false">
      <path class="masa" [attr.d]="dibujo().masa" />
      <path class="linea" [attr.d]="dibujo().linea" />
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .masa {
      fill: var(--tinta-papel);
    }
    .linea {
      fill: none;
      stroke: var(--tinta-negro);
      stroke-width: 4.5;
      stroke-linejoin: round;
    }
  `,
})
export class Pictograma {
  readonly clave = input.required<ClaveEstacion>();
  readonly roto = input(false);
  protected readonly dibujo = computed(() => DIBUJOS[this.roto() ? 'roto' : this.clave()]);
}
