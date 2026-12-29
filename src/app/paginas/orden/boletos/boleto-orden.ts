import { Component, computed, input, output } from '@angular/core';
import { crearRecortes } from '../../../cartel/diseno-cartel';
import { Estampa } from '../../../cartel/estampa';
import { Ilustracion } from '../../../cartel/ilustracion';
import { CodigoQr } from './codigo-qr';
import { BOLETO_HORIZONTAL, BOLETO_VERTICAL, trazarContorno } from './contorno';
import { DatosBoleto } from './datos-boleto';

export type Cara = 'frente' | 'reverso';

/** Un boleto con sus dos caras, acostado o parado. Lo mueve MotorEscenario; aquí solo se imprime. */
@Component({
  selector: 'app-boleto-orden',
  imports: [CodigoQr, Estampa, Ilustracion],
  host: {
    role: 'group',
    'data-carta': '',
    '[attr.aria-label]': "'Boleto ' + datos().cual",
    '[class.horizontal]': 'horizontal()',
    '[class.al-frente]': 'alFrente()',
    '[style.--papel]': "'var(--tinta-' + datos().tinta + ')'",
    '[style.--letra]': "'var(--tinta-' + datos().letra + ')'",
  },
  styleUrls: ['./boleto-orden.scss', './boleto-frente.scss'],
  templateUrl: './boleto-orden.html',
})
export class BoletoOrden {
  readonly datos = input.required<DatosBoleto>();
  readonly horizontal = input(false);
  readonly cara = input<Cara>('frente');
  /** Es el que está al frente del abanico */
  readonly alFrente = input(true);
  /** Se asoma detrás del que está al frente y se puede elegir */
  readonly elegible = input(false);
  readonly elegir = output<void>();

  protected readonly medidas = computed(() => (this.horizontal() ? BOLETO_HORIZONTAL : BOLETO_VERTICAL));
  protected readonly contorno = computed(() => trazarContorno(this.medidas()));
  protected readonly troquel = computed(() => {
    const { ancho, alto, corte, muesca } = this.medidas();
    const desde = muesca * 2 - 4;
    return this.horizontal() ? `M${corte} ${desde}V${alto - desde}` : `M${desde} ${corte}H${ancho - desde}`;
  });
  protected readonly nombre = computed(() =>
    this.horizontal() ? this.datos().horizontal : this.datos().vertical,
  );
  protected readonly recorte = computed(() => {
    const { arriba, izquierda } = crearRecortes(this.datos().diseno.corte);
    return this.horizontal() ? izquierda : arriba;
  });
  /** Un recinto muy largo se imprime más chico para que quepa completo */
  protected readonly lugarLargo = computed(
    () => this.datos().recinto.length + this.datos().ciudad.length > 62,
  );
}
