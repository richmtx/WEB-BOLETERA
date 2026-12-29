import { Component, computed, DOCUMENT, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, EMPTY, takeWhile } from 'rxjs';
import { Paso } from '../../modelos/paso';
import { ServicioOrdenes } from '../../servicios/servicio-ordenes';
import { sondearVisible } from '../../utilidades/sondeo';
import { leerRecorrido } from '../detras-de-camaras/recorrido';

const CADA_CUANTO = 5000;

/** Franja bajo el escenario que lleva a "Detrás de cámaras". Si el correo está fallando, lo cuenta. */
@Component({
  selector: 'app-acceso-camaras',
  imports: [RouterLink],
  host: { '[class.fallando]': "momento() === 'fallando'" },
  template: `
    <a [routerLink]="['/ordenes', ordenId(), 'detras-de-camaras']">
      <span role="status">{{ frase() }}</span>
      <strong>{{ momento() === 'fallando' ? 'Verlo en vivo' : 'Detrás de cámaras' }}</strong>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4L21 12L13 20M21 12H3" /></svg>
    </a>
  `,
  styles: `
    :host {
      display: block;
      color: var(--tinta-negro);
      background: var(--tinta-amarillo);
    }
    :host(.fallando) {
      background: var(--tinta-bermellon);
    }
    a {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--espacio-3);
      min-height: 3.25rem;
      padding: var(--espacio-1) var(--margen-pagina);
      color: inherit;
      line-height: 1.2;
      text-decoration: none;
      outline-offset: -6px;
    }
    strong {
      flex: none;
      font: 400 1.6rem / 1 var(--letra-cartel);
      text-transform: uppercase;
      text-decoration: underline;
      text-decoration-thickness: 0.08em;
      text-underline-offset: 0.14em;
    }
    svg {
      flex: none;
      width: 1.4rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 3;
    }
    @media (max-width: 30rem) {
      a {
        justify-content: space-between;
        gap: var(--espacio-2);
        font-size: 0.875rem;
      }
      strong {
        font-size: 1.35rem;
      }
    }
  `,
})
export class AccesoCamaras {
  private readonly ordenes = inject(ServicioOrdenes);
  private readonly documento = inject(DOCUMENT);

  readonly ordenId = input.required<string>();
  private readonly pasos = signal<readonly Paso[]>([]);

  protected readonly momento = computed(() => {
    const { averia, fin } = leerRecorrido(this.pasos());
    if (!averia) return 'normal';
    return fin === 'entregado' ? 'recuperado' : fin ? 'detenido' : 'fallando';
  });
  protected readonly frase = computed(() => {
    switch (this.momento()) {
      case 'fallando':
        return 'Tu correo está fallando, pero se repara solo.';
      case 'recuperado':
        return 'El correo falló y se recuperó solo.';
      case 'detenido':
        return 'El correo no salió. Tus boletos sí.';
      default:
        return '¿Cómo llegaron tus boletos?';
    }
  });

  constructor() {
    effect((alLimpiar) => {
      const id = this.ordenId();
      const consulta = sondearVisible(this.documento, CADA_CUANTO, () =>
        this.ordenes.obtenerBitacora(id).pipe(catchError(() => EMPTY)),
      )
        // Sin pasos es una orden antigua, y con el viaje terminado ya no cambia nada.
        .pipe(takeWhile((pasos) => pasos.length > 0 && !leerRecorrido(pasos).fin, true))
        .subscribe((pasos) => this.pasos.set(pasos));
      alLimpiar(() => consulta.unsubscribe());
    });
  }
}
