import { afterRenderEffect, Component, computed, DestroyRef, DOCUMENT, effect, ElementRef, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { elegirTintas } from '../../cartel/boleto';
import { disenarCartel } from '../../cartel/diseno-cartel';
import { Aviso } from '../../compartidos/aviso';
import { Movimiento } from '../../compartidos/movimiento';
import { pedirNoindex } from '../../compartidos/noindex';
import { Evento } from '../../modelos/evento';
import { Orden } from '../../modelos/orden';
import { ServicioEventos } from '../../servicios/servicio-eventos';
import { ServicioOrdenes } from '../../servicios/servicio-ordenes';
import { contarBoletos } from '../../utilidades/cantidad';
import { clasificarError } from '../../utilidades/errores-api';
import { AveriaCorreo } from './averia-correo';
import { CanalPasos } from './canal-pasos';
import { describir } from './contenido';
import { FichaDeEstacion } from './ficha-estacion';
import { MapaMetro } from './mapa-metro';
import { ClaveEstacion, leerRecorrido } from './recorrido';
import { RegistroTecnico } from './registro-tecnico';
import { Reproductor } from './reproductor';

const ACOSTADO = '(min-width: 44rem)';
/** Del tiempo de cada paso, lo que dura el trayecto; el resto es para leer */
const PARTE_DEL_VIAJE = 0.72;

/** setTimeout no acepta esperas más largas */
const ESPERA_MAXIMA = 2 ** 31 - 1;

type Carga = 'cargando' | 'listo' | 'no-existe' | 'invalida' | 'error';

const CONEXIONES = {
  conectando: 'Conectando',
  'en-vivo': 'En vivo',
  reconectando: 'Reconectando',
  sondeo: 'Consultando cada 3 s',
  cerrado: 'Recorrido terminado',
} as const;

/** "Detrás de cámaras": cómo viaja una compra por el sistema, en vivo. */
@Component({
  selector: 'app-detras-de-camaras',
  imports: [Aviso, AveriaCorreo, FichaDeEstacion, MapaMetro, RegistroTecnico, RouterLink],
  providers: [CanalPasos, Reproductor],
  host: {
    '(keydown.escape)': 'cerrarFicha()',
    '(wheel)': 'soltarVista()',
    '(touchmove)': 'soltarVista()',
    '[class.en-pausa]': 'funcion.oculta()',
  },
  styleUrl: './detras-de-camaras.scss',
  templateUrl: './detras-de-camaras.html',
})
export class DetrasDeCamaras {
  private readonly ordenes = inject(ServicioOrdenes);
  private readonly eventos = inject(ServicioEventos);
  private readonly destruir = inject(DestroyRef);
  private readonly documento = inject(DOCUMENT);
  private readonly movimiento = inject(Movimiento);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly canal = inject(CanalPasos);
  protected readonly funcion = inject(Reproductor);

  /** Viene de la ruta /ordenes/:id/detras-de-camaras */
  readonly id = input.required<string>();

  protected readonly orden = signal<Orden | null>(null);
  protected readonly evento = signal<Evento | null>(null);
  protected readonly carga = signal<Carga>('cargando');
  protected readonly acostado = signal(true);
  protected readonly abierta = signal<ClaveEstacion | null>(null);
  protected readonly anuncio = signal('');
  /** En vertical el mapa no cabe en una pantalla: la vista acompaña al boleto */
  private siguiendo = true;

  protected readonly cantidad = computed(() => this.orden()?.cantidad ?? 1);
  protected readonly boletos = computed(() => contarBoletos(this.cantidad()));
  protected readonly tinta = computed(() => {
    const evento = this.evento();
    if (!evento) return 'papel';
    const tintas = elegirTintas(disenarCartel(evento));
    // Una del cartel que resalte sobre el amarillo y no se confunda con el rojo de la falla.
    return (
      tintas.find((tinta) => !['amarillo', 'bermellon', 'papel'].includes(tinta)) ??
      tintas.find((tinta) => tinta !== 'amarillo') ??
      'papel'
    );
  });
  protected readonly recorrido = this.funcion.recorrido;
  protected readonly viaje = computed(() => Math.round(this.funcion.ritmo() * PARTE_DEL_VIAJE));
  /** Se apartó antes de que existiera la bitácora y ya no le pasará nada más */
  protected readonly esAntigua = computed(
    () => this.canal.sinPasos() && this.orden()?.estado !== 'pendiente',
  );
  protected readonly titular = computed(() =>
    this.canal.sinPasos()
      ? {
          titulo: 'Sin recorrido guardado',
          texto: 'Esta orden es de antes de que la boletera anotara cada paso. Aun así, puedes tocar las estaciones para ver cómo viaja una compra.',
        }
      : describir(this.recorrido(), this.cantidad(), this.yaPaso()),
  );
  protected readonly conexion = computed(() => CONEXIONES[this.canal.conexion()]);
  /** Se está poniendo al día: el paso en pantalla ya quedó atrás. La repetición lleva su propio aviso. */
  protected readonly yaPaso = computed(() => {
    if (this.funcion.repitiendo()) return false;
    if (!this.funcion.alDia()) return true;
    // El historial llega de uno en uno: el primer paso puede verse antes de que lleguen los demás.
    const { ultima, fin } = this.recorrido();
    return this.orden()?.estado !== 'pendiente' && !fin && (ultima === 0 || ultima === 1);
  });
  /** Se acabó el tiempo para pagar, aunque la API todavía no cierre la orden */
  private readonly vencio = signal(false);
  /** Depende de lo que se sabe de la orden, no de por dónde va la animación. */
  protected readonly puedePagar = computed(() => {
    const { ultima, fin } = leerRecorrido(this.canal.pasos());
    return this.orden()?.estado === 'pendiente' && !this.vencio() && !fin && ultima >= 0 && ultima < 2;
  });

  constructor() {
    pedirNoindex();
    this.seguirForma();

    effect((alLimpiar) => {
      const id = this.id();
      const consulta = untracked(() => this.empezar(id));
      alLimpiar(() => consulta.unsubscribe());
    });
    effect(() => {
      if (this.esAntigua()) untracked(() => this.canal.cerrar());
    });
    effect((alLimpiar) => {
      const limite = Date.parse(this.orden()?.expiraEn ?? '');
      let turno: ReturnType<typeof setTimeout>;
      const revisar = () => {
        const falta = limite - Date.now();
        this.vencio.set(falta <= 0);
        if (falta > 0) turno = setTimeout(revisar, Math.min(falta, ESPERA_MAXIMA));
      };
      revisar(); // Sin hora límite "falta" es NaN: nunca vence.
      alLimpiar(() => clearTimeout(turno));
    });
    // Se anuncia al ponerse al día, no en cada parada ni en cada segundo.
    effect(() => {
      if (this.carga() !== 'listo' || !this.funcion.alDia() || this.yaPaso()) return;
      const { titulo, texto } = this.titular();
      this.anuncio.set(`${titulo}. ${texto}`);
    });
    afterRenderEffect(() => this.acompanar());
    effect(() => {
      if (this.canal.conexion() === 'reconectando') this.anuncio.set('Se cortó la conexión. Reconectando.');
    });
  }

  /** Quien se desplaza por su cuenta deja de ser llevado hasta la siguiente repetición. */
  protected soltarVista(): void {
    this.siguiendo = false;
  }

  protected reintentar(): void {
    this.empezar(this.id());
  }

  protected alternarFicha(clave: ClaveEstacion): void {
    this.abierta.update((abierta) => (abierta === clave ? null : clave));
  }

  protected cerrarFicha(): void {
    if (!this.abierta()) return;
    // El botón "Cerrar" desaparece: el foco regresa a la estación.
    this.raiz.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus({ preventScroll: true });
    this.abierta.set(null);
  }

  protected alternarRepeticion(): void {
    if (this.funcion.repitiendo()) {
      this.funcion.terminarRepeticion();
      return;
    }
    this.abierta.set(null);
    this.anuncio.set('Repetición del viaje.');
    this.siguiendo = true;
    this.funcion.repetir();
  }

  private acompanar(): void {
    const { ultima, fin, averia } = this.recorrido();
    if (this.acostado() || ultima < 1 || !this.siguiendo) return;
    const behavior = this.movimiento.reducido() ? 'auto' : 'smooth';
    if (averia) {
      // El final del mapa queda justo encima del tablero, que con la falla crece.
      const mapa = this.raiz.querySelector<HTMLElement>('app-mapa-metro')!;
      mapa.style.scrollMarginBottom = `${this.raiz.querySelector<HTMLElement>('.tablero')!.offsetHeight}px`;
      mapa.scrollIntoView?.({ block: 'end', behavior });
      return;
    }
    const paradas = this.raiz.querySelectorAll('app-estacion-metro');
    paradas[fin === 'vencida' ? 0 : ultima].scrollIntoView?.({ block: 'center', behavior });
  }

  private empezar(id: string): Subscription {
    this.canal.cerrar();
    this.funcion.reiniciar();
    this.orden.set(null);
    this.evento.set(null);
    this.abierta.set(null);
    this.carga.set('cargando');
    return this.ordenes
      .obtener(id)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (orden) => {
          this.orden.set(orden);
          this.carga.set('listo');
          this.canal.abrir(id);
          this.traerEvento(orden.eventoId);
        },
        error: (error: unknown) => {
          const clase = clasificarError(error);
          this.carga.set(clase === 'no-existe' ? 'no-existe' : clase === 'invalido' ? 'invalida' : 'error');
        },
      });
  }

  /** Solo presta su nombre y su tinta: sin él, el boleto viaja en papel. */
  private traerEvento(id: number): void {
    this.evento.set(this.eventos.recordar(id));
    if (this.evento()) return;
    this.eventos
      .obtener(id)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({ next: (evento) => this.evento.set(evento), error: () => undefined });
  }

  private seguirForma(): void {
    const consulta = this.documento.defaultView?.matchMedia?.(ACOSTADO);
    if (!consulta) return;
    this.acostado.set(consulta.matches);
    const cambiar = () => this.acostado.set(consulta.matches);
    consulta.addEventListener?.('change', cambiar);
    this.destruir.onDestroy(() => consulta.removeEventListener?.('change', cambiar));
  }
}
