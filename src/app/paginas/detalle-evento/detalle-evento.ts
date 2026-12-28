import {
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { elegirLetra } from '../../cartel/boleto';
import { Cartel } from '../../cartel/cartel';
import { disenarCartel } from '../../cartel/diseno-cartel';
import { PilaBoletos } from '../../cartel/pila-boletos';
import { Aviso } from '../../compartidos/aviso';
import { EnlaceCartelera } from '../../compartidos/enlace-cartelera';
import { Movimiento } from '../../compartidos/movimiento';
import { Evento } from '../../modelos/evento';
import { ServicioEventos } from '../../servicios/servicio-eventos';
import { ServicioOrdenes } from '../../servicios/servicio-ordenes';
import {
  ajustarCantidad,
  calcularLimite,
  calcularTotal,
  contarBoletos,
  MAXIMO_POR_ORDEN,
} from '../../utilidades/cantidad';
import { clasificarError, leerMensajes } from '../../utilidades/errores-api';
import { formatearPrecio } from '../../utilidades/precio';
import { sondearVisible } from '../../utilidades/sondeo';
import { FichaEvento } from './ficha-evento';
import { FormularioCompra } from './formulario-compra';
import { SelectorCantidad } from './selector-cantidad';
import { crearFormulario, ErroresServidor, repartirErrores } from './validaciones';

const CADA_CUANTO = 10_000;
/** Lo que se queda a la vista el sello antes de pasar a la orden */
const PAUSA_SELLO = 1000;

type Carga = 'cargando' | 'listo' | 'no-existe' | 'error';
type Fase = 'libre' | 'enviando' | 'apartado';

@Component({
  selector: 'app-detalle-evento',
  imports: [Aviso, Cartel, EnlaceCartelera, FichaEvento, FormularioCompra, PilaBoletos, SelectorCantidad],
  styleUrl: './detalle-evento.scss',
  templateUrl: './detalle-evento.html',
})
export class DetalleEvento {
  private readonly servicio = inject(ServicioEventos);
  private readonly ordenes = inject(ServicioOrdenes);
  private readonly router = inject(Router);
  private readonly titulo = inject(Title);
  private readonly documento = inject(DOCUMENT);
  private readonly movimiento = inject(Movimiento);
  private espera: ReturnType<typeof setTimeout> | undefined;
  private salio = false;

  /** Viene de la ruta /eventos/:id */
  readonly id = input.required<string>();

  protected readonly formulario = crearFormulario();
  protected readonly evento = signal<Evento | null>(null);
  protected readonly carga = signal<Carga>('cargando');
  protected readonly fase = signal<Fase>('libre');
  protected readonly cantidad = signal(1);
  protected readonly aviso = signal('');
  protected readonly errores = signal<ErroresServidor>({});
  protected readonly sinConexion = signal(false);
  private readonly ahora = signal(Date.now());
  private readonly intento = signal(0);

  protected readonly venta = computed(() => {
    const evento = this.evento();
    if (evento && Date.parse(evento.fecha) <= this.ahora()) return 'pasado';
    return evento && evento.boletosDisponibles <= 0 ? 'agotado' : 'abierta';
  });
  protected readonly limite = computed(() => calcularLimite(this.evento()?.boletosDisponibles ?? 0));
  protected readonly textoLimite = computed(() =>
    this.limite() < MAXIMO_POR_ORDEN
      ? `Solo ${this.limite() === 1 ? 'queda' : 'quedan'} ${contarBoletos(this.limite())}.`
      : `Hasta ${MAXIMO_POR_ORDEN} por compra.`,
  );
  protected readonly total = computed(() =>
    formatearPrecio(calcularTotal(this.evento()?.precioCentavos ?? 0, this.cantidad())),
  );
  protected readonly panel = computed(() => {
    const evento = this.evento();
    return evento ? disenarCartel(evento).panel : 'papel';
  });
  protected readonly letra = computed(() => elegirLetra(this.panel()));

  /** Mientras se aparta no se consulta: los propios boletos parecerían ventas de alguien más. */
  private readonly consultando = computed(
    () => this.fase() === 'libre' && this.carga() !== 'no-existe',
  );

  constructor() {
    effect(() => {
      const recordado = this.servicio.recordar(this.id());
      untracked(() => {
        this.evento.set(null);
        this.carga.set('cargando');
        if (recordado) this.recibir(recordado);
      });
    });

    effect((alLimpiar) => {
      const id = this.id();
      this.intento();
      if (!this.consultando()) return;
      const consulta = sondearVisible(this.documento, CADA_CUANTO, () => this.consultar(id)).subscribe();
      alLimpiar(() => consulta.unsubscribe());
    });

    inject(DestroyRef).onDestroy(() => {
      this.salio = true;
      clearTimeout(this.espera);
    });
  }

  protected cambiarCantidad(paso: 1 | -1): void {
    this.aviso.set('');
    const disponibles = this.evento()?.boletosDisponibles ?? 0;
    this.cantidad.update((cantidad) => ajustarCantidad(cantidad + paso, disponibles));
  }

  protected reintentar(): void {
    this.carga.set('cargando');
    this.intento.update((n) => n + 1);
  }

  protected apartar(): void {
    const evento = this.evento();
    if (!evento || this.fase() !== 'libre' || this.formulario.invalid) return;
    this.fase.set('enviando');
    this.errores.set({});
    this.aviso.set('');

    const { nombre, correo } = this.formulario.getRawValue();
    // No se cancela al salir de la página: la API ya pudo haber creado la orden.
    this.ordenes
      .crear({
        eventoId: evento.id,
        nombreComprador: nombre.trim(),
        correoComprador: correo.trim(),
        cantidad: this.cantidad(),
      })
      .subscribe({
        next: (orden) => {
          if (this.salio) return;
          this.fase.set('apartado');
          this.aviso.set('Listo, tus boletos están apartados. Abriendo tu orden…');
          this.espera = setTimeout(
            () => this.router.navigate(['/ordenes', orden.id]),
            this.movimiento.reducido() ? PAUSA_SELLO / 2 : PAUSA_SELLO,
          );
        },
        error: (error: unknown) => !this.salio && this.explicarFallo(error, evento.id),
      });
  }

  private explicarFallo(error: unknown, id: number): void {
    const mensajes = leerMensajes(error);
    switch (clasificarError(error)) {
      case 'conflicto':
        // Primero se sabe cuántos quedan y después se vuelve a abrir el formulario.
        this.consultar(id).subscribe((actualizado) => {
          if (this.salio) return;
          this.fase.set('libre');
          if (!actualizado) this.errores.set({ general: mensajes.join('. ') || 'Ya no alcanzan los boletos.' });
          else if (this.venta() === 'abierta') {
            const quedan = this.evento()!.boletosDisponibles;
            this.aviso.set(
              `No alcanzaron los boletos: ${quedan === 1 ? 'queda' : 'quedan'} ${quedan.toLocaleString('es-MX')}. Tus datos siguen aquí; revisa la cantidad y vuelve a apartar.`,
            );
          }
        });
        return;
      case 'no-existe':
        this.evento.set(null);
        this.carga.set('no-existe');
        break;
      case 'invalido':
        this.errores.set(repartirErrores(mensajes.length ? mensajes : ['Revisa tus datos.']));
        break;
      case 'sin-respuesta':
        this.errores.set({
          general:
            'La boletera no respondió y no sabemos si alcanzó a apartar tus boletos. Si los apartó y no los pagas, se liberan solos. Revisa tu conexión antes de intentarlo otra vez.',
        });
        break;
      default:
        this.errores.set({ general: 'La boletera tuvo un problema. Espera un momento y vuelve a intentarlo.' });
    }
    this.fase.set('libre');
  }

  /** Emite true si pudo actualizar el evento. */
  private consultar(id: string | number) {
    return this.servicio.obtener(id).pipe(
      map((evento) => {
        this.sinConexion.set(false);
        this.recibir(evento);
        return true;
      }),
      catchError((error: unknown) => {
        if (['no-existe', 'invalido'].includes(clasificarError(error))) {
          this.evento.set(null);
          this.carga.set('no-existe');
        } else if (this.evento()) this.sinConexion.set(true);
        else this.carga.set('error');
        return of(false);
      }),
    );
  }

  private recibir(evento: Evento): void {
    const elegidos = this.cantidad();
    this.ahora.set(Date.now());
    this.evento.set(evento);
    this.carga.set('listo');
    this.titulo.setTitle(`${evento.nombre} | Boletera`);
    this.cantidad.set(ajustarCantidad(elegidos, evento.boletosDisponibles));
    if (evento.boletosDisponibles > 0 && this.cantidad() < elegidos) {
      this.aviso.set(
        `Alguien se adelantó: ajustamos tu compra a ${contarBoletos(this.cantidad())}, ${evento.boletosDisponibles === 1 ? 'el que queda' : 'los que quedan'}.`,
      );
    } else if (evento.boletosDisponibles <= 0) this.aviso.set('');
  }
}
