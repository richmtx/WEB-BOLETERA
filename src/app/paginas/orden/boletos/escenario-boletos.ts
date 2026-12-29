import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Movimiento } from '../../../compartidos/movimiento';
import { Evento } from '../../../modelos/evento';
import { BoletoEmitido } from '../../../modelos/orden';
import { contarBoletos } from '../../../utilidades/cantidad';
import { medirDistancia, VECINOS } from './abanico';
import { BoletoOrden, Cara } from './boleto-orden';
import { elegirLuz, nombrarArchivo, reunirDatos } from './datos-boleto';
import { FondoEscenario } from './fondo-escenario';
import { ImagenBoleto } from './imagen-boleto';
import { MotorEscenario } from './motor-escenario';
import { cargarTipografias, TEXTURA, traerImagen } from './recursos';
import { RegistroImpresion } from './registro-impresion';
import { Taquilla } from './taquilla';

/** Menos que esto es un toque; más, un deslizamiento o un jalón */
const UMBRAL_ARRASTRE = 8;
/** Si una tipografía o la textura no llegan, la función empieza sin ellas */
const ESPERA_RECURSOS = 4000;
/** Un equipo lento tampoco espera más que esto a que se asiente la pantalla */
const ESPERA_CALMA = 900;
const ACOSTADO = '(min-width: 44rem) and (min-aspect-ratio: 1/1)';

interface Gesto {
  id: number;
  x: number;
  y: number;
  /** De qué lado del boleto se agarró, de -1 a 1 */
  lado: number;
  inicio: number;
  ancho: number;
  arrastrando: boolean;
}

/**
 * El escenario de una orden pagada. La taquilla imprime, la persona arranca el boleto
 * y se abre el abanico para verlos, voltearlos y guardarlos.
 */
@Component({
  selector: 'app-escenario-boletos',
  imports: [BoletoOrden, FondoEscenario, Taquilla],
  providers: [MotorEscenario],
  host: { '(keydown)': 'alTeclear($event)', '[class.horizontal]': 'horizontal()', '[attr.data-fase]': 'fase()' },
  styleUrls: ['./escenario-boletos.scss', './controles.scss'],
  templateUrl: './escenario-boletos.html',
})
export class EscenarioBoletos {
  private readonly motor = inject(MotorEscenario);
  private readonly movimiento = inject(Movimiento);
  private readonly registro = inject(RegistroImpresion);
  private readonly imagen = inject(ImagenBoleto);
  private readonly documento = inject(DOCUMENT);
  private readonly destruir = inject(DestroyRef);
  private readonly inyector = inject(Injector);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly sala = viewChild.required<ElementRef<HTMLElement>>('sala');
  private readonly luces = viewChild.required<ElementRef<HTMLElement>>('luces');

  readonly boletos = input.required<BoletoEmitido[]>();
  readonly evento = input.required<Evento | null>();
  readonly ordenId = input.required<string>();
  /** El pago se acaba de confirmar: si no se ha visto, se imprime */
  readonly reciente = input(false);

  protected readonly datos = computed(() =>
    this.boletos().map((boleto) => reunirDatos(boleto, this.boletos().length, this.evento())),
  );
  protected readonly luz = computed(() => elegirLuz(this.datos()[0].diseno));
  protected readonly varios = computed(() => this.boletos().length > 1);
  protected readonly cuantos = computed(() => contarBoletos(this.boletos().length));
  protected readonly horizontal = signal(false);
  protected readonly activo = signal(0);
  protected readonly cara = signal<Cara>('frente');
  protected readonly fase = signal<'preparando' | 'imprimiendo' | 'colgando' | 'abierto'>('preparando');
  protected readonly guardado = signal<'nada' | 'generando' | 'fallo'>('nada');
  protected readonly anuncio = signal('');
  protected readonly puedeRepetir = signal(false);

  protected readonly puentes = Array.from({ length: 13 });

  private gesto: Gesto | null = null;
  private seDeslizo = false;
  private arrancando = false;
  /** Cambia al saltar o repetir, para descartar una espera que ya no aplica */
  private funcion = 0;

  constructor() {
    this.seguirForma();
    afterNextRender(() => {
      this.motor.montar(this.sala().nativeElement, this.luces().nativeElement);
      this.seguirTamano();
      this.puedeRepetir.set(!this.movimiento.reducido());
      const estreno = this.reciente() && !this.registro.yaImpresa(this.ordenId());
      if (estreno && !this.movimiento.reducido()) {
        void this.imprimir();
        return;
      }
      if (estreno) this.registro.registrar(this.ordenId());
      this.motor.terminar();
      this.fase.set('abierto');
    });
  }

  // ——— La función: imprimir, jalar, arrancar ———

  protected repetir(): void {
    this.activo.set(0);
    this.cara.set('frente');
    this.guardado.set('nada');
    this.moverFoco('.saltar');
    void this.imprimir();
  }

  protected saltar(): void {
    this.funcion++;
    this.motor.terminar();
    this.presentar();
  }

  /** Botón y teclado: el papel cede igual que si lo jalaran. */
  protected arrancar(): void {
    if (this.fase() !== 'colgando' || this.arrancando) return;
    this.arrancando = true;
    this.motor.jalarSolo(() => this.desprender());
  }

  private async imprimir(): Promise<void> {
    const funcion = ++this.funcion;
    this.arrancando = false;
    this.fase.set('preparando');
    this.motor.preparar();
    this.anuncio.set('Imprimiendo tus boletos.');
    await this.esperarRecursos();
    await this.esperarPestana();
    await this.esperarCalma();
    if (funcion !== this.funcion || this.destruir.destroyed) return;
    this.fase.set('imprimiendo');
    this.motor.imprimir(() => {
      this.fase.set('colgando');
      this.anuncio.set('Tu boleto cuelga de la taquilla. Usa el botón Arrancar boleto.');
    });
  }

  private desprender(): void {
    this.gesto = null;
    this.motor.desprender();
    this.presentar();
  }

  private presentar(): void {
    this.registro.registrar(this.ordenId());
    this.moverFoco('.voltear');
    this.fase.set('abierto');
    this.anuncio.set(this.varios() ? `Tus ${this.cuantos()} están listos.` : 'Tu boleto está listo.');
  }

  // ——— El abanico ———

  protected esElegible(indice: number): boolean {
    const distancia = Math.abs(medirDistancia(indice, this.activo(), this.boletos().length));
    return this.fase() === 'abierto' && distancia > 0 && distancia <= VECINOS;
  }

  protected voltear(): void {
    if (this.fase() !== 'abierto') return;
    this.cara.update((cara) => (cara === 'frente' ? 'reverso' : 'frente'));
    this.motor.voltear(this.cara() === 'reverso');
    this.anuncio.set(this.cara() === 'reverso' ? 'Reverso, con el código QR.' : 'Frente del boleto.');
  }

  protected avanzar(direccion: 1 | -1): void {
    const total = this.boletos().length;
    this.mostrar((this.activo() + direccion + total) % total, direccion);
  }

  protected elegir(indice: number): void {
    const direccion = medirDistancia(indice, this.activo(), this.boletos().length) > 0 ? 1 : -1;
    // El botón elegido desaparece al pasar al frente.
    this.moverFoco('.voltear');
    this.mostrar(indice, direccion);
  }

  private mostrar(indice: number, direccion: 1 | -1): void {
    if (!this.varios() || this.fase() !== 'abierto') return;
    this.activo.set(indice);
    this.cara.set('frente');
    this.guardado.update((guardado) => (guardado === 'fallo' ? 'nada' : guardado));
    this.motor.cambiar(indice, direccion);
    this.anuncio.set(`Boleto ${this.datos()[indice].cual}, frente.`);
  }

  protected asomar(evento: PointerEvent, indice: number): void {
    if (evento.pointerType === 'mouse' && this.fase() === 'abierto') this.motor.asomar(indice);
  }

  protected alTeclear(evento: KeyboardEvent): void {
    // Alt + flecha es "Atrás" en el navegador.
    if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return;
    if (evento.key !== 'ArrowRight' && evento.key !== 'ArrowLeft') return;
    if (!this.varios() || this.fase() !== 'abierto') return;
    evento.preventDefault();
    this.avanzar(evento.key === 'ArrowRight' ? 1 : -1);
  }

  // ——— Gestos sobre el boleto del frente ———

  protected alBajar(evento: PointerEvent, indice: number): void {
    this.seDeslizo = false;
    if (indice !== this.activo() || !evento.isPrimary || evento.button > 0 || this.arrancando) return;
    // Con mouse solo se jala; para cambiar de boleto se hace clic en él.
    if (this.fase() === 'abierto' ? evento.pointerType === 'mouse' : this.fase() !== 'colgando') return;
    const elemento = evento.currentTarget as HTMLElement;
    const caja = elemento.getBoundingClientRect();
    this.gesto = {
      id: evento.pointerId,
      x: evento.clientX,
      y: evento.clientY,
      lado: caja.width ? ((evento.clientX - caja.left) / caja.width) * 2 - 1 : 0,
      inicio: evento.timeStamp,
      ancho: elemento.offsetWidth || 1,
      arrastrando: false,
    };
    if (this.fase() === 'colgando') elemento.setPointerCapture?.(evento.pointerId);
  }

  protected alMover(evento: PointerEvent, indice: number): void {
    const { gesto } = this;
    if (gesto?.id === evento.pointerId) {
      this.seguirGesto(evento, gesto);
    } else if (evento.pointerType === 'mouse' && indice === this.activo() && this.fase() === 'abierto') {
      const caja = (evento.currentTarget as Element).getBoundingClientRect();
      this.motor.inclinar(
        ((evento.clientX - caja.left) / caja.width) * 2 - 1,
        ((evento.clientY - caja.top) / caja.height) * 2 - 1,
      );
    }
  }

  private seguirGesto(evento: PointerEvent, gesto: Gesto): void {
    const dx = evento.clientX - gesto.x;
    const dy = evento.clientY - gesto.y;
    if (this.fase() === 'colgando') {
      if (this.motor.jalar(dx, dy, gesto.lado)) {
        // El clic que sigue al soltar no debe voltear el boleto recién arrancado.
        this.seDeslizo = true;
        this.desprender();
      }
      return;
    }
    if (!gesto.arrastrando) {
      if (Math.hypot(dx, dy) < UMBRAL_ARRASTRE) return;
      this.seDeslizo = true;
      // En vertical manda el desplazamiento de la página (touch-action: pan-y).
      if (Math.abs(dx) <= Math.abs(dy)) {
        this.gesto = null;
        return;
      }
      gesto.arrastrando = true;
      (evento.currentTarget as Element).setPointerCapture?.(evento.pointerId);
    }
    if (this.varios()) this.motor.deslizar(dx);
  }

  protected alSoltar(evento: PointerEvent): void {
    const { gesto } = this;
    if (gesto?.id !== evento.pointerId) return;
    this.gesto = null;
    if (this.fase() === 'colgando') {
      this.motor.soltarJalon();
      return;
    }
    if (!gesto.arrastrando || !this.varios()) return;
    const dx = evento.clientX - gesto.x;
    const rapido = Math.abs(dx) / Math.max(1, evento.timeStamp - gesto.inicio) > 0.45;
    if (Math.abs(dx) > gesto.ancho * 0.24 || (rapido && Math.abs(dx) > 24)) this.avanzar(dx < 0 ? 1 : -1);
    else this.motor.soltarDeslizado();
  }

  protected alCancelar(): void {
    if (!this.gesto) return;
    this.gesto = null;
    if (this.fase() === 'colgando') this.motor.soltarJalon();
    else this.motor.soltarDeslizado();
  }

  protected alSalir(): void {
    this.motor.asomar(-1);
    this.motor.enderezar();
  }

  /** Comodidad para mouse y dedo; el botón "Voltear" hace lo mismo para todos. */
  protected alTocar(indice: number): void {
    if (indice === this.activo() && !this.seDeslizo) this.voltear();
  }

  // ——— Guardar ———

  protected async guardar(): Promise<void> {
    if (this.guardado() === 'generando') return;
    const indice = this.activo();
    this.guardado.set('generando');
    this.anuncio.set('Generando la imagen de tu boleto.');
    try {
      await this.imagen.guardar(this.datos()[indice], nombrarArchivo(this.boletos()[indice]));
      this.guardado.set('nada');
      this.anuncio.set('Imagen lista. Revisa tus descargas.');
    } catch {
      this.guardado.set('fallo');
    }
  }

  // ——— Entorno ———

  private async esperarRecursos(): Promise<void> {
    const carga = Promise.all([
      cargarTipografias(this.documento, this.datos()[0]),
      traerImagen(this.documento, TEXTURA),
    ]);
    const limite = new Promise((resolver) => setTimeout(resolver, ESPERA_RECURSOS));
    await Promise.race([carga, limite]).catch(() => undefined);
  }

  /** Deja que el navegador termine de pintar la sala, para que la función empiece fluida. */
  private esperarCalma(): Promise<void> {
    return new Promise((resolver) => {
      const limite = setTimeout(resolver, ESPERA_CALMA);
      let anterior = 0;
      let seguidos = 0;
      const mirar = (ahora: number) => {
        seguidos = ahora - anterior < 25 ? seguidos + 1 : 0;
        anterior = ahora;
        if (seguidos < 6) {
          requestAnimationFrame(mirar);
          return;
        }
        clearTimeout(limite);
        resolver();
      };
      requestAnimationFrame(mirar);
    });
  }

  private async esperarPestana(): Promise<void> {
    while (this.documento.hidden) {
      await new Promise((resolver) =>
        this.documento.addEventListener('visibilitychange', resolver, { once: true }),
      );
    }
  }

  /** Acostado en pantallas anchas y parado en las altas: siempre la forma que se ve más grande. */
  private seguirForma(): void {
    const consulta = this.documento.defaultView?.matchMedia?.(ACOSTADO);
    if (!consulta) return;
    this.horizontal.set(consulta.matches);
    const cambiar = () => this.horizontal.set(consulta.matches);
    consulta.addEventListener?.('change', cambiar);
    this.destruir.onDestroy(() => consulta.removeEventListener?.('change', cambiar));
  }

  private seguirTamano(): void {
    if (typeof ResizeObserver === 'undefined') return;
    let primera = true;
    const observador = new ResizeObserver(() => {
      if (!primera) this.motor.medir();
      primera = false;
    });
    observador.observe(this.sala().nativeElement);
    this.destruir.onDestroy(() => observador.disconnect());
  }

  /** Si el foco estaba en un control que va a desaparecer, pasa al que lo reemplaza. */
  private moverFoco(selector: string): void {
    if (!this.raiz.contains(this.documento.activeElement)) return;
    afterNextRender(
      () => this.raiz.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }),
      { injector: this.inyector },
    );
  }
}
