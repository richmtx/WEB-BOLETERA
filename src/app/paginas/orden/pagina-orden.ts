import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { fromEvent, Subscription } from 'rxjs';
import { Aviso } from '../../compartidos/aviso';
import { EnlaceCartelera } from '../../compartidos/enlace-cartelera';
import { pedirNoindex } from '../../compartidos/noindex';
import { Evento } from '../../modelos/evento';
import { Orden } from '../../modelos/orden';
import { Redireccion } from '../../servicios/redireccion';
import { ServicioEventos } from '../../servicios/servicio-eventos';
import { ServicioOrdenes } from '../../servicios/servicio-ordenes';
import { calcularRestante, calcularUrgencia } from '../../utilidades/contador';
import { clasificarError, leerMensajes } from '../../utilidades/errores-api';
import { formatearPrecio } from '../../utilidades/precio';
import { sondearHasta } from '../../utilidades/sondeo';
import { esUrlDeStripe } from '../../utilidades/url-pago';
import { AccesoCamaras } from './acceso-camaras';
import { CargaBoletos } from './boletos/carga-boletos';
import { EscenarioBoletos } from './boletos/escenario-boletos';
import { adelantarLetraCartel } from './boletos/recursos';
import { ContadorOrden } from './contador-orden';
import { Esperando } from './esperando';
import { deducirVista, PLAZOS, TITULOS } from './estado-orden';
import { InterruptorFalla } from './interruptor-falla';
import { ResumenOrden } from './resumen-orden';

const CADA_CUANTO = 2000;
/** Si la letra del cartel no llega, el escenario se abre sin ella */
const PLAZO_LETRA = 3000;

type Carga = 'cargando' | 'listo' | 'no-existe' | 'invalida' | 'error';

@Component({
  selector: 'app-pagina-orden',
  imports: [
    AccesoCamaras,
    Aviso,
    ContadorOrden,
    EnlaceCartelera,
    EscenarioBoletos,
    Esperando,
    InterruptorFalla,
    ResumenOrden,
    RouterLink,
  ],
  providers: [CargaBoletos],
  host: { '[class.con-escenario]': 'hayBoletos()' },
  styleUrl: './pagina-orden.scss',
  templateUrl: './pagina-orden.html',
})
export class PaginaOrden {
  private readonly ordenes = inject(ServicioOrdenes);
  private readonly eventos = inject(ServicioEventos);
  protected readonly entrega = inject(CargaBoletos);
  private readonly redireccion = inject(Redireccion);
  private readonly destruir = inject(DestroyRef);
  private readonly documento = inject(DOCUMENT);
  private readonly inyector = inject(Injector);
  private readonly encabezado = viewChild<ElementRef<HTMLElement>>('encabezado');

  /** Viene de la ruta /ordenes/:id */
  readonly id = input.required<string>();
  /** ?pago=exitoso o ?pago=cancelado, según de dónde regrese Stripe */
  readonly pago = input<string>();

  protected readonly orden = signal<Orden | null>(null);
  protected readonly evento = signal<Evento | null>(null);
  protected readonly sinEvento = signal(false);
  protected readonly carga = signal<Carga>('cargando');
  protected readonly pagando = signal(false);
  protected readonly avisoPago = signal('');
  protected readonly anuncio = signal('');
  private readonly ahora = signal(Date.now());
  private readonly esperaAgotada = signal(false);
  /** La orden pasó de pendiente a pagada con la página abierta */
  private readonly seConfirmoAqui = signal(false);
  /** Se volvieron a pedir los boletos después de un fallo */
  private readonly reintentando = signal(false);
  /** Sin la letra del cartel, los textos del escenario brincarían al llegar */
  private readonly letraLista = signal(false);

  protected readonly vista = computed(() => {
    const orden = this.orden();
    return orden
      ? deducirVista(orden, {
          pago: this.pago(),
          ahora: this.ahora(),
          esperaAgotada: this.esperaAgotada(),
        })
      : 'pendiente';
  });
  protected readonly titulo = computed(() => TITULOS[this.vista()]);
  protected readonly total = computed(() => formatearPrecio(this.orden()?.totalCentavos ?? 0));
  protected readonly restante = computed(() => {
    const limite = this.orden()?.expiraEn;
    return limite ? calcularRestante(limite, this.ahora()) : Infinity;
  });
  private readonly urgencia = computed(() => calcularUrgencia(this.restante()));

  protected readonly tono = computed(() => {
    switch (this.vista()) {
      case 'pendiente':
        return this.urgencia() === 'normal' ? 'azul' : this.urgencia();
      case 'confirmando':
      case 'sin-confirmar':
        return 'amarillo';
      case 'venciendo':
      case 'sin-cierre':
        return 'rojo';
      case 'cancelada':
        return 'rosa';
      case 'pagada':
        return 'turquesa';
    }
  });
  /**
   * Todavía no se sabe qué diseño toca. Una orden pagada espera aquí hasta tener todo, para pasar
   * de una vez al escenario. Al reintentar ya hay un diseño en pantalla, y ese se queda.
   */
  protected readonly enEspera = computed(() => {
    if (!this.orden()) return this.carga() === 'cargando';
    if (this.vista() !== 'pagada' || this.reintentando()) return false;
    const estado = this.entrega.estado();
    return estado === 'cargando' || (estado !== 'fallo' && !(this.letraLista() && (this.evento() || this.sinEvento())));
  });
  /** Boletos y evento listos; sin evento también se muestran, porque el QR es lo que importa */
  protected readonly hayBoletos = computed(
    () =>
      this.vista() === 'pagada' &&
      this.entrega.estado() === 'listo' &&
      this.letraLista() &&
      (!!this.evento() || this.sinEvento()),
  );
  protected readonly esperaBoletos = computed(
    () => !this.hayBoletos() && ['cargando', 'listo'].includes(this.entrega.estado()),
  );
  /** Solo así se imprimen: al volver de Stripe o al confirmarse en pantalla */
  protected readonly pagoReciente = computed(
    () => this.pago() === 'exitoso' || this.seConfirmoAqui(),
  );
  protected readonly textoTiempo = computed(() => {
    switch (this.urgencia()) {
      case 'rojo':
        return 'Último minuto. Paga ya o los boletos vuelven a la venta.';
      case 'amarillo':
        return 'Quedan menos de 5 minutos para pagar.';
      default:
        return 'Es lo que tienes para pagar antes de que vuelvan a la venta.';
    }
  });

  private reintento = Subscription.EMPTY;

  private readonly relojEncendido = computed(
    () => !!this.orden()?.expiraEn && this.vista() === 'pendiente',
  );

  constructor() {
    pedirNoindex();
    this.traerLetra();

    effect((alLimpiar) => {
      const id = this.id();
      const consulta = untracked(() => this.empezar(id));
      alLimpiar(() => consulta.unsubscribe());
    });

    effect((alLimpiar) => {
      if (!this.relojEncendido()) return;
      let turno: ReturnType<typeof setTimeout>;
      const marcar = () => {
        this.ahora.set(Date.now());
        // Cae justo en el cambio de segundo; el dato siempre sale de la hora límite.
        const resto = untracked(this.restante) % 1000;
        turno = setTimeout(marcar, resto || 1000);
      };
      untracked(marcar);
      alLimpiar(() => clearTimeout(turno));
    });

    effect((alLimpiar) => {
      const plazo = PLAZOS[this.vista()];
      const id = this.id();
      if (!plazo) return;
      const consulta = sondearHasta(CADA_CUANTO, plazo, () => this.ordenes.obtener(id)).subscribe({
        next: (orden) => this.guardarOrden(orden),
        complete: () => this.esperaAgotada.set(true),
      });
      alLimpiar(() => consulta.unsubscribe());
    });

    effect((alLimpiar) => {
      const id = this.id();
      if (this.vista() !== 'pagada') return;
      const pedido = untracked(() => this.entrega.pedir(id));
      alLimpiar(() => this.soltarPedido(pedido));
    });

    effect(() => this.anunciar());
    effect(() => {
      this.vista();
      this.hayBoletos();
      this.enEspera();
      untracked(() => this.cuidarFoco());
    });

    this.escucharRegresos();
  }

  protected pagar(): void {
    if (this.pagando() || this.vista() !== 'pendiente') return;
    this.pagando.set(true);
    this.avisoPago.set('');
    this.ordenes
      .pagar(this.id())
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: ({ url }) => {
          if (this.vista() === 'pendiente' && esUrlDeStripe(url)) {
            this.redireccion.ir(url); // El botón sigue bloqueado mientras cambia de página.
            return;
          }
          this.pagando.set(false);
          this.avisoPago.set('La dirección de pago no es de Stripe, así que no la abrimos. Intenta de nuevo más tarde.');
        },
        error: (error: unknown) => this.explicarFallo(error),
      });
  }

  protected revisarOtraVez(): void {
    this.esperaAgotada.set(false);
  }

  protected pedirBoletos(): void {
    this.reintentando.set(true);
    this.reintento.unsubscribe();
    this.reintento = this.entrega.pedir(this.id());
    // El botón desaparece mientras se intenta: el foco pasa al título.
    this.encabezado()?.nativeElement.focus({ preventScroll: true });
  }

  protected anotarFallas(fallasCorreoSimuladas: number): void {
    this.orden.update((orden) => orden && { ...orden, fallasCorreoSimuladas });
  }

  /** La API avisó que la orden ya no está pendiente. */
  protected revisarOrden(): void {
    this.consultar(this.id());
  }

  protected reintentar(): void {
    this.carga.set('cargando');
    this.consultar(this.id());
  }

  private empezar(id: string): Subscription {
    this.orden.set(null);
    this.seConfirmoAqui.set(false);
    this.reintentando.set(false);
    this.evento.set(null);
    this.carga.set('cargando');
    this.esperaAgotada.set(false);
    const recienCreada = this.ordenes.tomarRecienCreada(id);
    if (recienCreada) this.recibir(recienCreada);
    return this.consultar(id);
  }

  private consultar(id: string): Subscription {
    return this.ordenes
      .obtener(id)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (orden) => this.recibir(orden),
        error: (error: unknown) => {
          if (this.orden()) return; // Ya hay una orden en pantalla: se queda.
          const clase = clasificarError(error);
          this.carga.set(clase === 'no-existe' ? 'no-existe' : clase === 'invalido' ? 'invalida' : 'error');
        },
      });
  }

  private guardarOrden(orden: Orden): void {
    const anterior = this.orden();
    if (anterior && anterior.estado !== 'pagada' && orden.estado === 'pagada') {
      this.seConfirmoAqui.set(true);
    }
    this.orden.set(orden);
  }

  private traerLetra(): void {
    const seguir = () => this.letraLista.set(true);
    const limite = setTimeout(seguir, PLAZO_LETRA);
    this.destruir.onDestroy(() => clearTimeout(limite));
    adelantarLetraCartel(this.documento).then(seguir, seguir);
  }

  private soltarPedido(pedido: Subscription): void {
    pedido.unsubscribe();
    this.reintento.unsubscribe();
  }

  private recibir(orden: Orden): void {
    this.ahora.set(Date.now());
    this.guardarOrden(orden);
    this.carga.set('listo');
    if (this.evento()?.id === orden.eventoId) return;
    this.evento.set(this.eventos.recordar(orden.eventoId));
    if (this.evento()) return;
    this.eventos
      .obtener(orden.eventoId)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (evento) => this.evento.set(evento),
        error: () => this.sinEvento.set(true),
      });
  }

  private explicarFallo(error: unknown): void {
    switch (clasificarError(error)) {
      case 'conflicto': {
        // La orden cambió: se muestra su estado real y, si sigue pendiente, la razón de la API.
        const razon = leerMensajes(error).join('. ') || 'Por ahora no se puede pagar esta orden.';
        this.ordenes
          .obtener(this.id())
          .pipe(takeUntilDestroyed(this.destruir))
          .subscribe({
            next: (orden) => {
              this.recibir(orden);
              this.terminarPago(razon);
            },
            error: () => this.terminarPago(razon),
          });
        return;
      }
      case 'no-existe':
        this.orden.set(null);
        this.carga.set('no-existe');
        this.terminarPago('');
        return;
      case 'sin-respuesta':
        this.terminarPago('No pudimos abrir el pago. No se hizo ningún cobro. Revisa tu conexión e intenta de nuevo.');
        return;
      default:
        this.terminarPago('Stripe no respondió. No se hizo ningún cobro. Intenta de nuevo en un momento.');
    }
  }

  private terminarPago(aviso: string): void {
    this.pagando.set(false);
    this.avisoPago.set(aviso);
  }

  /** Solo habla al cambiar de estado o de urgencia, nunca cada segundo. */
  private anunciar(): void {
    if (this.carga() !== 'listo') return;
    const titulo = this.titulo();
    const pendiente = this.vista() === 'pendiente';
    const urgencia = this.urgencia();
    const restante = untracked(this.restante);
    if (!pendiente) this.anuncio.set(titulo);
    else if (urgencia === 'rojo') this.anuncio.set('Queda un minuto o menos para pagar.');
    else if (urgencia === 'amarillo') this.anuncio.set('Quedan 5 minutos o menos para pagar.');
    else if (Number.isFinite(restante)) {
      this.anuncio.set(`${titulo}. Tienes ${Math.ceil(restante / 60_000)} minutos para pagar.`);
    } else this.anuncio.set(titulo);
  }

  /** Si el botón con el foco va a desaparecer, el foco pasa al nuevo título. */
  private cuidarFoco(): void {
    const encabezado = this.encabezado()?.nativeElement;
    const activo = this.documento.activeElement;
    if (!encabezado?.parentElement?.contains(activo)) return;
    encabezado.focus({ preventScroll: true });
    // El escenario trae su propio título: si reemplaza a éste, se lleva el foco.
    afterNextRender(() => this.encabezado()?.nativeElement.focus({ preventScroll: true }), {
      injector: this.inyector,
    });
  }

  /** Al volver a la pestaña o desde Stripe con "Atrás", la orden pudo cambiar. */
  private escucharRegresos(): void {
    const revisar = () => {
      this.ahora.set(Date.now());
      if (this.orden() && this.vista() === 'pendiente') this.consultar(this.id());
    };
    fromEvent(this.documento, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => !this.documento.hidden && revisar());

    const ventana = this.documento.defaultView;
    if (!ventana) return;
    fromEvent<PageTransitionEvent>(ventana, 'pageshow')
      .pipe(takeUntilDestroyed())
      .subscribe((evento) => {
        if (!evento.persisted) return;
        this.pagando.set(false);
        revisar();
      });
  }
}
