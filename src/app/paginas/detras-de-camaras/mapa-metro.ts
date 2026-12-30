import { afterRenderEffect, Component, computed, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { Tinta } from '../../cartel/diseno-cartel';
import { elegirLetra } from '../../cartel/boleto';
import { Estampa } from '../../cartel/estampa';
import { Movimiento } from '../../compartidos/movimiento';
import { formatearLapso } from '../../utilidades/lapso';
import { BOLETO_HORIZONTAL, trazarContorno } from '../orden/boletos/contorno';
import { EstacionMetro } from './estacion-metro';
import { ClaveEstacion, Recorrido } from './recorrido';
import { PLANO_ALTO, PLANO_ANCHO, reposar, trazarTramo, trazarViaje, ubicar } from './trazo';

/** La línea de metro: seis estaciones, el riel que se va imprimiendo y el boleto que viaja. */
@Component({
  selector: 'app-mapa-metro',
  imports: [EstacionMetro, Estampa],
  host: {
    '[class.acostado]': 'acostado()',
    '[style.--ancho]': 'plano().ancho',
    '[style.--alto]': 'plano().alto',
    '[style.--radio]': 'plano().radio',
    '[style.--viaje]': "duracion() + 'ms'",
  },
  styleUrl: './mapa-metro.scss',
  template: `
    <div class="plano">
      <svg class="riel" [attr.viewBox]="caja()" aria-hidden="true" focusable="false">
        @for (tramo of tramos(); track tramo.i) {
          <path class="cama" [attr.d]="tramo.d" />
          <path class="hueco" [attr.d]="tramo.d" />
          <path class="impreso" [class.lleno]="tramo.lleno" [attr.d]="tramo.d" pathLength="1" />
        }
        @if (corte(); as punto) {
          <g class="corte" [attr.transform]="'translate(' + punto[0] + ' ' + punto[1] + ')'">
            <path class="vacio" d="M-13 -34L5 -8L-7 6L13 34L27 34L9 6L21 -8L3 -34Z" />
            <path d="M-13 -34L5 -8L-7 6L13 34M3 -34L21 -8L9 6L27 34" />
          </g>
        }
      </svg>

      <ol>
        @for (estacion of recorrido().estaciones; track estacion.clave) {
          <li>
            <app-estacion-metro
              [estacion]="estacion"
              [arriba]="acostado() && $even"
              [vertical]="!acostado()"
              [yaPaso]="yaPaso()"
              [abierta]="abierta() === estacion.clave"
              [attr.data-sacudida]="sacudida() && estacion.clave === 'correo' ? sacudida() : null"
              [style.left]="porcentaje(plano().estaciones[$index][0], plano().ancho)"
              [style.top]="porcentaje(plano().estaciones[$index][1], plano().alto)"
              [style.--al-letrero]="alLetrero($index)"
              (elegir)="elegir.emit(estacion.clave)"
            />
          </li>
        }
      </ol>

      <div class="lapsos" aria-hidden="true">
        @for (lapso of lapsos(); track lapso.i) {
          <span [style.left]="lapso.x" [style.top]="lapso.y">+{{ lapso.texto }}</span>
        }
      </div>

      <svg class="viajero" [attr.viewBox]="caja()" aria-hidden="true" focusable="false">
        <g #boleto [class.oculto]="recorrido().ultima < 0">
          <g [attr.transform]="escala()">
            <path [attr.d]="contorno" [style.fill]="'var(--tinta-' + tinta() + ')'" />
            <text x="400" y="372" [style.fill]="'var(--tinta-' + letra() + ')'">×{{ cantidad() }}</text>
            <path class="troquel" d="M786 60V420" [style.stroke]="'var(--tinta-' + letra() + ')'" />
          </g>
        </g>
      </svg>

      @if (recorrido().fin === 'entregado') {
        <app-estampa class="sello" texto="Entregado" aria-hidden="true" [quieta]="reducido" />
      }
    </div>
  `,
})
export class MapaMetro {
  protected readonly reducido = inject(Movimiento).reducido();
  private readonly boleto = viewChild.required<ElementRef<SVGGElement>>('boleto');

  readonly recorrido = input.required<Recorrido>();
  readonly acostado = input.required<boolean>();
  readonly tinta = input.required<Tinta>();
  readonly cantidad = input.required<number>();
  /** Cuánto tarda el boleto en llegar a la siguiente estación */
  readonly duracion = input.required<number>();
  readonly abierta = input<ClaveEstacion | null>(null);
  readonly yaPaso = input(false);
  readonly elegir = output<ClaveEstacion>();

  protected readonly contorno = trazarContorno(BOLETO_HORIZONTAL);
  protected readonly plano = computed(() => (this.acostado() ? PLANO_ANCHO : PLANO_ALTO));
  protected readonly caja = computed(() => `0 0 ${this.plano().ancho} ${this.plano().alto}`);
  protected readonly letra = computed(() => elegirLetra(this.tinta()));
  protected readonly escala = computed(() =>
    this.acostado() ? 'scale(0.082) translate(-500 -240)' : 'scale(0.058) translate(-500 -240)',
  );
  /** Al vencer, el boleto regresa a donde empezó */
  private readonly parada = computed(() => {
    const { ultima, fin } = this.recorrido();
    return fin === 'vencida' ? 0 : ultima;
  });
  protected readonly tramos = computed(() => {
    const { ultima, fin } = this.recorrido();
    return [0, 1, 2, 3, 4].map((i) => ({
      i,
      d: trazarTramo(this.plano(), i),
      lleno: i < ultima && fin !== 'vencida',
    }));
  });
  protected readonly corte = computed(() => {
    const { ultima, fin } = this.recorrido();
    return fin === 'vencida' ? ubicar(this.plano(), Math.max(0, ultima), 0.5) : null;
  });
  protected readonly lapsos = computed(() =>
    this.recorrido().estaciones.flatMap(({ lapso }, i) => {
      if (lapso === null || this.recorrido().fin === 'vencida') return [];
      const [x, y] = ubicar(this.plano(), i - 1, 0.5);
      const { ancho, alto } = this.plano();
      return { i, texto: formatearLapso(lapso), x: this.porcentaje(x, ancho), y: this.porcentaje(y, alto) };
    }),
  );
  /** Alterna con cada falla: al cambiar de animación, la sacudida se repite */
  protected readonly sacudida = computed(() => {
    const { averia, fin } = this.recorrido();
    if (!averia || fin === 'entregado') return null;
    return averia.fallas % 2 ? 'impar' : 'par';
  });

  private anterior = -1;

  constructor() {
    afterRenderEffect(() => this.mover(this.parada()));
  }

  protected porcentaje(valor: number, total: number): string {
    return `${(valor / total) * 100}%`;
  }

  /** En vertical, los letreros empiezan en la misma columna aunque los discos se alternen. */
  protected alLetrero(i: number): number {
    const { ancho, radio, estaciones } = this.plano();
    return ancho + 12 - estaciones[i][0] - radio;
  }

  private mover(parada: number): void {
    const elemento = this.boleto().nativeElement;
    const plano = this.plano();
    const desde = this.anterior;
    this.anterior = parada;
    if (parada < 0) return;
    const poner = ({ x, y, giro }: { x: number; y: number; giro: number }) =>
      `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${giro.toFixed(1)}deg)`;
    elemento.style.transform = poner(reposar(plano, parada));
    if (desde < 0 || desde === parada || this.reducido) return;
    elemento.getAnimations?.().forEach((animacion) => animacion.cancel());
    elemento.animate?.(
      trazarViaje(plano, desde, parada).map((cuadro) => ({ transform: poner(cuadro) })),
      { duration: this.duracion(), easing: 'cubic-bezier(0.5, 0, 0.25, 1)' },
    );
  }
}
