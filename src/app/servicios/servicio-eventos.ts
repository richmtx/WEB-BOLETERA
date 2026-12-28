import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { Evento } from '../modelos/evento';
import { soloFuturos } from '../utilidades/filtros';

export type EstadoCarga = 'cargando' | 'listo' | 'error';

const ESPERA_MAXIMA = 15_000;

@Injectable({ providedIn: 'root' })
export class ServicioEventos {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/eventos`;

  private readonly _eventos = signal<Evento[]>([]);
  private readonly _estado = signal<EstadoCarga>('cargando');

  /** Lo último que se supo de cada evento, para pintar la siguiente página sin esperar */
  private readonly conocidos = new Map<number, Evento>();

  /** Eventos futuros, en el orden de la API */
  readonly eventos = this._eventos.asReadonly();
  readonly estado = this._estado.asReadonly();

  /** Pide la cartelera. Si ya había una en pantalla, la actualiza sin quitarla. */
  cargar(): void {
    const yaHabia = this._estado() === 'listo';
    if (!yaHabia) this._estado.set('cargando');
    this.http
      .get<Evento[]>(this.url)
      .pipe(timeout(ESPERA_MAXIMA))
      .subscribe({
        next: (eventos) => {
          eventos.forEach((evento) => this.conocidos.set(evento.id, evento));
          this._eventos.set(soloFuturos(eventos, new Date()));
          this._estado.set('listo');
        },
        error: () => {
          if (!yaHabia) this._estado.set('error');
        },
      });
  }

  recordar(id: string | number): Evento | null {
    return this.conocidos.get(Number(id)) ?? null;
  }

  obtener(id: string | number): Observable<Evento> {
    return this.http
      .get<Evento>(`${this.url}/${encodeURIComponent(id)}`)
      .pipe(
        timeout(ESPERA_MAXIMA),
        tap((evento) => this.conocidos.set(evento.id, evento)),
      );
  }
}
