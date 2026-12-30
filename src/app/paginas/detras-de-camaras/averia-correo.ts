import { Component, computed, input } from '@angular/core';
import { formatearRestante } from '../../utilidades/contador';
import { Averia, Fin } from './recorrido';

/** El parte de la falla: cuenta regresiva, intentos perforados como en un boleto y código del error. */
@Component({
  selector: 'app-averia-correo',
  host: { '[attr.data-fin]': 'fin()' },
  styleUrl: './averia-correo.scss',
  template: `
    @if (!fin()) {
      <div class="cuenta" role="timer">
        @if (restante() && !yaPaso()) {
          <span class="rotulo">Próximo intento en</span>
          <b>{{ cifras() }}</b>
        } @else {
          <span class="rotulo">Intento {{ intento() + 1 }}</span>
          <b class="palabra">{{ yaPaso() ? 'Ya se hizo' : 'Reintentando' }}</b>
        }
      </div>
    }
    <div class="parte">
      <p class="usados">
        <strong>{{ intento() }} de {{ total() }}</strong>
        {{ intento() === 1 && total() === 1 ? 'intento falló' : 'intentos fallaron' }}
      </p>
      <div class="perforaciones" aria-hidden="true">
        @for (marca of marcas(); track $index) {
          <i [class]="marca"></i>
        }
      </div>
      <p>
        <span class="origen">{{ averia().ultima.simulado ? 'Falla simulada a propósito' : 'Falla real' }}</span>
        @if (averia().ultima.codigoError; as codigo) {
          <code>{{ codigo }}</code>
        }
      </p>
    </div>
  `,
})
export class AveriaCorreo {
  readonly averia = input.required<Averia>();
  readonly restante = input.required<number | null>();
  readonly fin = input.required<Fin>();
  /** El recorrido se está poniendo al día: ese reintento quedó atrás */
  readonly yaPaso = input(false);

  protected readonly cifras = computed(() => formatearRestante(this.restante() ?? 0));
  protected readonly intento = computed(() => this.averia().ultima.intento ?? this.averia().fallas);
  protected readonly total = computed(() =>
    Math.max(this.averia().ultima.intentosTotales ?? 0, this.intento()),
  );
  protected readonly marcas = computed(() =>
    Array.from({ length: this.total() }, (_, i) => {
      if (i < this.intento()) return 'usada';
      return i === this.intento() && this.fin() === 'entregado' ? 'buena' : '';
    }),
  );
}
