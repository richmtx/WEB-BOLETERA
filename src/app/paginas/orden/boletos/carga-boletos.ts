import { inject, Injectable, signal } from '@angular/core';
import { catchError, of, Subscription, take, throwError } from 'rxjs';
import { BoletoEmitido } from '../../../modelos/orden';
import { ServicioOrdenes } from '../../../servicios/servicio-ordenes';
import { clasificarError } from '../../../utilidades/errores-api';
import { sondearHasta } from '../../../utilidades/sondeo';

export const CADA_INTENTO = 2000;
export const PLAZO_INTENTOS = 20_000;

export type EstadoBoletos = 'cargando' | 'listo' | 'vacia' | 'fallo';

/** Trae los boletos de una orden pagada. Los códigos viven solo en memoria. */
@Injectable()
export class CargaBoletos {
  private readonly ordenes = inject(ServicioOrdenes);

  private readonly _estado = signal<EstadoBoletos>('cargando');
  private readonly _boletos = signal<BoletoEmitido[]>([]);

  readonly estado = this._estado.asReadonly();
  readonly boletos = this._boletos.asReadonly();

  /** Insiste con 409 o sin red; cualquier otro fallo se avisa de inmediato. */
  pedir(id: string): Subscription {
    this._estado.set('cargando');
    this._boletos.set([]);
    return sondearHasta(CADA_INTENTO, PLAZO_INTENTOS, () =>
      this.ordenes.obtenerBoletos(id).pipe(
        catchError((error: unknown) => {
          const pasajero = ['conflicto', 'sin-respuesta'].includes(clasificarError(error));
          return pasajero ? throwError(() => error) : of(null);
        }),
      ),
    )
      .pipe(take(1))
      .subscribe({
        next: (boletos) => {
          this._boletos.set(boletos ?? []);
          this._estado.set(!boletos ? 'fallo' : boletos.length ? 'listo' : 'vacia');
        },
        complete: () => {
          if (this._estado() === 'cargando') this._estado.set('fallo');
        },
      });
  }
}
