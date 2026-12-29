import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, tap, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { BoletoEmitido, DatosOrden, Orden } from '../modelos/orden';
import { Paso } from '../modelos/paso';

const ESPERA_CONSULTA = 15_000;
const ESPERA_ENVIO = 30_000;

/** Ningún envío se reintenta solo: repetirlo podría crear otra orden. */
@Injectable({ providedIn: 'root' })
export class ServicioOrdenes {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/ordenes`;
  private recienCreada: Orden | null = null;

  crear({ eventoId, nombreComprador, correoComprador, cantidad }: DatosOrden): Observable<Orden> {
    return this.http
      .post<Orden>(this.url, { eventoId, nombreComprador, correoComprador, cantidad })
      .pipe(
        timeout(ESPERA_ENVIO),
        tap((orden) => (this.recienCreada = orden)),
      );
  }

  obtener(id: string): Observable<Orden> {
    return this.http.get<Orden>(this.ruta(id)).pipe(timeout(ESPERA_CONSULTA));
  }

  /** Solo responde si la orden está pagada; las órdenes antiguas dan una lista vacía. */
  obtenerBoletos(id: string): Observable<BoletoEmitido[]> {
    return this.http.get<BoletoEmitido[]>(`${this.ruta(id)}/boletos`).pipe(timeout(ESPERA_CONSULTA));
  }

  pagar(id: string): Observable<{ url: string }> {
    return this.http.post<{ url: string }>(`${this.ruta(id)}/pago`, null).pipe(timeout(ESPERA_ENVIO));
  }

  /** Todo lo que le ha pasado a la orden. Las anteriores a la bitácora dan una lista vacía. */
  obtenerBitacora(id: string): Observable<Paso[]> {
    return this.http.get<Paso[]>(`${this.ruta(id)}/bitacora`).pipe(timeout(ESPERA_CONSULTA));
  }

  urlEnVivo(id: string): string {
    return `${this.ruta(id)}/bitacora/en-vivo`;
  }

  /** Solo con la API en modo demo: cuántos intentos del correo fallarán a propósito. */
  simularFallas(id: string, cantidad: number): Observable<{ cantidad: number }> {
    return this.http
      .post<{ cantidad: number }>(`${this.ruta(id)}/fallas-correo`, { cantidad })
      .pipe(timeout(ESPERA_ENVIO));
  }

  /** La orden que se acaba de apartar, para pintarla sin esperar. Se entrega una vez y vive solo en memoria. */
  tomarRecienCreada(id: string): Orden | null {
    const orden = this.recienCreada;
    this.recienCreada = null;
    return orden?.id === id ? orden : null;
  }

  private ruta(id: string): string {
    return `${this.url}/${encodeURIComponent(id)}`;
  }
}
