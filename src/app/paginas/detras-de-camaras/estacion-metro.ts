import { Component, computed, input, output } from '@angular/core';
import { formatearHora, formatearLapso } from '../../utilidades/lapso';
import { FICHAS, leerLetrero } from './contenido';
import { Pictograma } from './pictograma';
import { Estacion } from './recorrido';

/** Una parada del mapa. Empieza solo con la plancha negra y recibe su tinta al completarse. */
@Component({
  selector: 'app-estacion-metro',
  imports: [Pictograma],
  host: {
    '[attr.data-estado]': 'estacion().estado',
    '[class.arriba]': 'arriba()',
    '[class.vertical]': 'vertical()',
    '[style.--tinta]': "'var(--tinta-' + ficha().tinta + ')'",
  },
  styleUrl: './estacion-metro.scss',
  template: `
    <button type="button" aria-controls="tablero-camaras" [attr.aria-expanded]="abierta()" (click)="elegir.emit()">
      <span class="solo-lectores">{{ descripcion() }}</span>
      <span class="disco" aria-hidden="true">
        <span class="tinta"></span>
        <app-pictograma [clave]="estacion().clave" [roto]="rota()" />
        @if (estacion().estado === 'lista') {
          <svg class="palomita" viewBox="0 0 24 24"><path d="M5 12.500L10 17.500L19 7" /></svg>
        }
      </span>
      <span class="letrero" aria-hidden="true">
        <span class="nombre">{{ ficha().nombre }}</span>
        <span class="tecnologia">{{ ficha().tecnologia }}</span>
        <span class="estado">{{ dato() }}</span>
      </span>
    </button>
  `,
})
export class EstacionMetro {
  readonly estacion = input.required<Estacion>();
  /** El letrero va arriba del disco, en vez de abajo */
  readonly arriba = input(false);
  readonly vertical = input(false);
  readonly abierta = input(false);
  /** El recorrido se está poniendo al día: lo que se ve ya ocurrió */
  readonly yaPaso = input(false);
  readonly elegir = output<void>();

  protected readonly ficha = computed(() => FICHAS[this.estacion().clave]);
  protected readonly rota = computed(() => ['averiada', 'detenida'].includes(this.estacion().estado));
  private readonly letrero = computed(() =>
    leerLetrero(this.estacion().estado, !!this.estacion().paso, this.yaPaso()),
  );
  /** Una estación lista enseña su hora; las demás, su estado con palabras */
  protected readonly dato = computed(() => {
    const { estado, paso } = this.estacion();
    if (estado !== 'lista') return this.letrero();
    return paso ? formatearHora(paso.creadoEn) : 'Sin registro';
  });
  protected readonly descripcion = computed(() => {
    const { paso, lapso } = this.estacion();
    const partes = [this.ficha().nombre, this.ficha().tecnologia, this.letrero()];
    if (paso) partes.push(formatearHora(paso.creadoEn));
    if (lapso !== null) partes.push(`${formatearLapso(lapso)} después de la estación anterior`);
    return `${partes.join(', ')}.`;
  });
}
