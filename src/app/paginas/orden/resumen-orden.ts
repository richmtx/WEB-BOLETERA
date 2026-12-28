import { Component, computed, input } from '@angular/core';
import { disenarCartel } from '../../cartel/diseno-cartel';
import { Ilustracion } from '../../cartel/ilustracion';
import { PilaBoletos } from '../../cartel/pila-boletos';
import { TitularCartel } from '../../cartel/titular-cartel';
import { Evento } from '../../modelos/evento';
import { Orden } from '../../modelos/orden';
import { contarBoletos } from '../../utilidades/cantidad';
import { formatearFecha } from '../../utilidades/fecha';
import { formatearPrecio } from '../../utilidades/precio';
import { VistaOrden } from './estado-orden';

/** Talón de la compra: qué se apartó, cuántos y cuánto cuesta. */
@Component({
  selector: 'app-resumen-orden',
  imports: [Ilustracion, PilaBoletos, TitularCartel],
  styleUrl: './resumen-orden.scss',
  template: `
    @if (evento(); as datos) {
      <div class="escena">
        <app-ilustracion [dibujo]="diseno()!" />
        <app-pila-boletos
          [evento]="datos"
          [cantidad]="orden().cantidad"
          [sello]="sello()"
          [quieta]="true"
          [selloQuieto]="vista() === 'pendiente'"
        />
      </div>
      <h2><app-titular-cartel [nombre]="datos.nombre" /></h2>
      <p class="cuando">
        {{ fecha() }}
        <span>{{ datos.lugar }}</span>
      </p>
    } @else {
      <h2 class="sin-evento">Resumen de tu orden</h2>
      @if (sinEvento()) {
        <p class="cuando">No pudimos traer los datos del evento, pero tu orden sigue aquí.</p>
      }
    }
    <dl>
      <div>
        <dt>Cantidad</dt>
        <dd>{{ boletos() }}</dd>
      </div>
      <div>
        <dt>Precio por boleto</dt>
        <dd>{{ precio() }}</dd>
      </div>
      <div class="total">
        <dt>Total</dt>
        <dd>{{ total() }} <small>MXN</small></dd>
      </div>
    </dl>
  `,
})
export class ResumenOrden {
  readonly orden = input.required<Orden>();
  readonly evento = input.required<Evento | null>();
  readonly sinEvento = input(false);
  readonly vista = input.required<VistaOrden>();

  protected readonly diseno = computed(() => {
    const evento = this.evento();
    return evento && disenarCartel(evento);
  });
  protected readonly sello = computed(() => {
    switch (this.vista()) {
      case 'cancelada':
        return 'Vencida';
      case 'pagada':
        return 'Pagada';
      case 'pendiente':
        return 'Apartado';
      default:
        return '';
    }
  });
  protected readonly fecha = computed(() => formatearFecha(this.evento()!.fecha).completa);
  protected readonly boletos = computed(() => contarBoletos(this.orden().cantidad));
  protected readonly precio = computed(() => formatearPrecio(this.orden().precioUnitarioCentavos));
  protected readonly total = computed(() => formatearPrecio(this.orden().totalCentavos));
}
