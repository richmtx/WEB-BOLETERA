import { computed, DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { catchError, distinctUntilChanged, EMPTY, fromEvent, map, Subscription } from 'rxjs';
import { Paso, TIPOS_PASO } from '../../modelos/paso';
import { ServicioOrdenes } from '../../servicios/servicio-ordenes';
import { sondearVisible } from '../../utilidades/sondeo';
import { juntarPasos, leerRecorrido, medirEspera } from './recorrido';

export type Conexion = 'conectando' | 'en-vivo' | 'reconectando' | 'sondeo' | 'cerrado';

export const CADA_CONSULTA = 3000;
/** Al conectar, la API manda todo lo guardado de golpe: lo que llega en este lapso es historial */
const TANDA = 700;
/** Tras el paso final se espera un momento, por si el historial trae más */
const DESPEDIDA = 1000;

/**
 * Los pasos reales de una orden: por el canal en vivo y, si la API lo rechaza, preguntando
 * cada 3 segundos. Con la pestaña oculta se desconecta; al volver, el historial la pone al día.
 */
@Injectable()
export class CanalPasos {
  private readonly ordenes = inject(ServicioOrdenes);
  private readonly documento = inject(DOCUMENT);

  private readonly _pasos = signal<readonly Paso[]>([]);
  private readonly _conexion = signal<Conexion>('conectando');
  private readonly listaVacia = signal(false);
  readonly pasos = this._pasos.asReadonly();
  readonly conexion = this._conexion.asReadonly();
  /** La API confirmó que no guarda pasos de esta orden */
  readonly sinPasos = computed(() => this.listaVacia() && !this._pasos().length);

  private id = '';
  private fuente: EventSource | null = null;
  private consultas = new Subscription();
  private visibilidad = Subscription.EMPTY;
  private espera?: ReturnType<typeof setTimeout>;
  private despedida?: ReturnType<typeof setTimeout>;

  private readonly historial = new Set<number>();
  /** Hora de este equipo en la que toca cada reintento */
  private readonly limites = new Map<number, number>();
  /** Diferencia con el reloj de la API; solo se conoce cuando un paso llega en vivo */
  private desfase = 0;
  private abiertoEn = 0;
  private consultadoEn = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cerrar());
  }

  abrir(id: string): void {
    this.cerrar();
    this.id = id;
    this._pasos.set([]);
    this.listaVacia.set(false);
    this.historial.clear();
    this.limites.clear();
    this._conexion.set('conectando');
    this.visibilidad = fromEvent(this.documento, 'visibilitychange')
      .pipe(
        map(() => this.documento.hidden),
        distinctUntilChanged(),
      )
      .subscribe((oculta) => (oculta ? this.soltar() : this.conectar()));
    if (!this.documento.hidden) this.conectar();
  }

  cerrar(): void {
    this.visibilidad.unsubscribe();
    this.soltar();
    this._conexion.set('cerrado');
  }

  /** Ya estaba guardado al conectar: se cuenta más rápido que lo que pasa en este momento. */
  esHistorial(paso: Paso): boolean {
    return this.historial.has(paso.id);
  }

  limiteDe(paso: Paso): number {
    return this.limites.get(paso.id) ?? 0;
  }

  private conectar(): void {
    this.soltar();
    const fuente = new EventSource(this.ordenes.urlEnVivo(this.id));
    this.fuente = fuente;
    this.abiertoEn = Infinity;
    fuente.onopen = () => {
      this.abiertoEn = Date.now();
      this._conexion.set('en-vivo');
      this.espera = setTimeout(() => this.comprobarVacia(), TANDA);
    };
    fuente.onmessage = ({ data }: MessageEvent<string>) => {
      const paso = leerPaso(data);
      if (paso) this.recibir([paso], Date.now() - this.abiertoEn < TANDA);
    };
    fuente.onerror = () => {
      clearTimeout(this.espera);
      if (fuente.readyState !== EventSource.CLOSED) {
        this._conexion.set('reconectando'); // El navegador insiste solo.
        return;
      }
      this.soltar();
      this.sondear();
    };
  }

  private sondear(): void {
    this.consultadoEn = 0;
    this.consultas.add(
      sondearVisible(this.documento, CADA_CONSULTA, () =>
        this.ordenes.obtenerBitacora(this.id).pipe(
          catchError(() => {
            this._conexion.set('reconectando');
            return EMPTY;
          }),
        ),
      ).subscribe((pasos) => {
        this._conexion.set('sondeo');
        // Lo que apareció desde la consulta anterior acaba de pasar.
        const reciente = Date.now() - this.consultadoEn < CADA_CONSULTA * 2;
        this.consultadoEn = Date.now();
        this.listaVacia.set(!pasos.length);
        this.recibir(pasos, !reciente);
      }),
    );
  }

  private recibir(recibidos: readonly Paso[], esHistorial: boolean): void {
    const anteriores = this._pasos();
    const pasos = juntarPasos(anteriores, recibidos);
    if (pasos === anteriores) return;
    const ahora = Date.now();
    const conocidos = new Set(anteriores.map(({ id }) => id));
    for (const paso of pasos) if (!conocidos.has(paso.id)) this.anotar(paso, ahora, esHistorial);
    this._pasos.set(pasos);
    clearTimeout(this.despedida);
    if (leerRecorrido(pasos).fin) this.despedida = setTimeout(() => this.cerrar(), DESPEDIDA);
  }

  private anotar(paso: Paso, ahora: number, esHistorial: boolean): void {
    if (esHistorial) this.historial.add(paso.id);
    else this.desfase = ahora - Date.parse(paso.creadoEn);
    const espera = medirEspera(paso);
    if (espera === null) return;
    // En vivo se cuenta desde que llegó. Del historial no se sabe cuánto hace: ahí decide el reloj.
    const segunReloj = Date.parse(paso.proximoIntentoEn!) + this.desfase;
    this.limites.set(paso.id, esHistorial ? Math.min(segunReloj, ahora + espera) : ahora + espera);
  }

  /** Una lista vacía no manda ningún mensaje por el canal: hay que preguntarla. */
  private comprobarVacia(): void {
    if (this._pasos().length) return;
    this.consultas.add(
      this.ordenes
        .obtenerBitacora(this.id)
        .pipe(catchError(() => EMPTY))
        .subscribe((pasos) => {
          this.listaVacia.set(!pasos.length);
          this.recibir(pasos, true);
        }),
    );
  }

  private soltar(): void {
    clearTimeout(this.espera);
    clearTimeout(this.despedida);
    this.fuente?.close();
    this.fuente = null;
    this.consultas.unsubscribe();
    this.consultas = new Subscription();
  }
}

/** Un mensaje que no se entiende se ignora: no debe tirar el tablero. */
function leerPaso(datos: string): Paso | null {
  try {
    const paso = JSON.parse(datos) as Paso;
    return Number.isInteger(paso?.id) && TIPOS_PASO.includes(paso.tipo) ? paso : null;
  } catch {
    return null;
  }
}
