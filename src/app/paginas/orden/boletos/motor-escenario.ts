import { DestroyRef, inject, Injectable } from '@angular/core';
import { Movimiento } from '../../../compartidos/movimiento';
import { acomodar, medirDistancia } from './abanico';
import { Resorte } from './resorte';

/** Momentos de la impresión, en segundos desde que todo está listo */
export const GUION = { encender: 0.6, imprimir: 1.35, tirones: 7, cadaTiron: 0.29, colgar: 3.6 } as const;
/** Cuánto hay que jalar, en píxeles, para que el boleto se desprenda */
export const JALON = 130;

const INCLINACION = 15;
const DESFASE = [-9, 6, 16];
/** Tamaño del boleto mientras cuelga: al arrancarlo crece hacia la sala */
const ESCALA_COLGADO = 0.8;
const INVITACIONES = 3;
/** Un cuadro lento no atrasa la función, pero volver a la pestaña tampoco la adelanta de golpe */
const SALTO = 0.25;

interface Carta {
  raiz: HTMLElement;
  eje: HTMLElement;
  capas: SVGElement[];
  brillo: HTMLElement;
  sombra: SVGElement;
  sello: HTMLElement;
  x: Resorte;
  y: Resorte;
  giro: Resorte;
  escala: Resorte;
  opacidad: Resorte;
  /** 0 es el frente y 180 el reverso */
  angulo: Resorte;
}

interface Maquina {
  raiz: HTMLElement;
  boca: HTMLElement;
  focos: HTMLElement[];
  luz: HTMLElement;
  tira: HTMLElement;
  puentes: { elemento: HTMLElement; lado: number; roto: boolean }[];
}

interface Cita {
  cuando: number;
  hacer: () => void;
}

type Fase = 'imprimiendo' | 'colgando' | 'abierto';

/**
 * Mueve todo el escenario con un solo requestAnimationFrame: taquilla, papel, abanico,
 * inclinación, volteo y sello. Solo escribe transform y opacity, y descansa en reposo.
 * Lleva su propio reloj: si la pestaña se oculta, la escena se pausa.
 */
@Injectable()
export class MotorEscenario {
  private readonly movimiento = inject(Movimiento);
  private sala!: HTMLElement;
  private maquina!: Maquina;
  private cartas: Carta[] = [];
  private medidas = { sala: 0, ancho: 1, alto: 1, boca: 0, tira: 0 };

  private fase: Fase = 'abierto';
  private activa = 0;
  private reverso = false;
  private asomada = -1;
  private abanico = true;
  /** Avance del dedo al deslizar, en píxeles; null si no se desliza */
  private deslizado: number | null = null;
  private cambio: { indice: number; direccion: 1 | -1; cita?: Cita } | null = null;

  private readonly cursor = { x: new Resorte(0, 130, 17, 0.002), y: new Resorte(0, 130, 17, 0.002) };
  /** Cuánto ha salido el papel de la ranura, de 0 a 1 */
  private readonly salida = new Resorte(1, 700, 38, 0.001);
  private readonly balanceo = new Resorte(0, 34, 2.6, 0.05);
  private readonly jalon = { x: new Resorte(0), y: new Resorte(0), giro: new Resorte(0, 170, 20, 0.02) };
  private readonly caja = { y: new Resorte(0, 210, 20), temblor: new Resorte(0, 2600, 30), opacidad: new Resorte(0, 200, 28, 0.01) };
  private readonly luz = new Resorte(1, 90, 14, 0.01);
  private readonly golpe = { escala: new Resorte(1, 420, 25, 0.005), opacidad: new Resorte(1, 500, 40, 0.01) };

  private cuadro = 0;
  private anterior = 0;
  private reloj = 0;
  private agenda: Cita[] = [];
  private invitacion?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.cuadro);
      clearTimeout(this.invitacion);
    });
  }

  montar(sala: HTMLElement, luz: HTMLElement): void {
    this.sala = sala;
    const uno = (selector: string, desde: ParentNode = sala) => desde.querySelector<HTMLElement>(selector)!;
    const varios = (selector: string) => [...sala.querySelectorAll<HTMLElement>(selector)];
    const puentes = varios('[data-puente]');
    this.maquina = {
      raiz: uno('[data-maquina]'),
      boca: uno('[data-boca]'),
      focos: varios('[data-foco]'),
      tira: uno('[data-tira]'),
      luz,
      puentes: puentes.map((elemento, i) => ({ elemento, lado: ((i + 0.5) / puentes.length) * 2 - 1, roto: false })),
    };
    this.cartas = varios('[data-carta]').map((raiz) => ({
      raiz,
      eje: uno('[data-eje]', raiz),
      capas: [...raiz.querySelectorAll<SVGElement>('[data-capa]')],
      brillo: uno('[data-brillo]', raiz),
      sombra: raiz.querySelector<SVGElement>('[data-sombra]')!,
      sello: uno('[data-sello]', raiz),
      x: new Resorte(0, 150, 18),
      y: new Resorte(0, 150, 18),
      giro: new Resorte(0, 140, 15, 0.02),
      escala: new Resorte(1, 170, 19, 0.001),
      opacidad: new Resorte(1, 160, 26, 0.01),
      angulo: new Resorte(0, 95, 15, 0.08),
    }));
    this.medir();
  }

  /** Vuelve a leer tamaños, al montar o si cambió la ventana, y recoloca sin animar. */
  medir(): void {
    const primera = this.cartas[0].raiz;
    this.medidas = {
      sala: this.sala.offsetHeight,
      ancho: primera.offsetWidth || 1,
      alto: primera.offsetHeight || 1,
      boca: this.maquina.raiz.offsetTop + this.maquina.boca.offsetTop + this.maquina.boca.offsetHeight / 2,
      tira: this.maquina.tira.offsetHeight,
    };
    this.sala.style.setProperty('--boca', `${this.medidas.boca}px`);
    this.apuntar();
    for (const carta of this.cartas) this.asentar(carta);
    this.pintar();
  }

  // ——— Impresión y arranque ———

  /** Sala a oscuras y ranura vacía, en espera de que todo esté cargado. */
  preparar(): void {
    this.reiniciar('imprimiendo');
    this.abanico = false;
    this.apuntar();
    for (const carta of this.cartas) this.asentar(carta);
    this.salida.fijar(0);
    this.luz.fijar(0.12);
    this.caja.y.fijar(-this.medidas.boca * 1.6);
    // Casi invisible, pero ya pintada: así su entrada no tropieza.
    this.caja.opacidad.fijar(0.01);
    this.golpe.opacidad.fijar(0);
    for (const foco of this.maquina.focos) foco.style.opacity = '0';
    this.pintar();
  }

  imprimir(alColgar: () => void): void {
    this.caja.y.destino = 0;
    this.caja.opacidad.destino = 1;
    this.maquina.focos.forEach((foco, i) => {
      this.agendar(GUION.encender + i * 0.035, () => (foco.style.opacity = '1'));
    });
    // Parpadea una vez antes de quedarse encendida, como un tubo viejo.
    this.agendar(GUION.encender, () => (this.luz.valor = 0.8));
    this.agendar(GUION.encender + 0.12, () => (this.luz.valor = 0.25));
    this.agendar(GUION.encender + 0.24, () => (this.luz.destino = 1));
    for (let i = 0; i < GUION.tirones; i++) {
      this.agendar(GUION.imprimir + i * GUION.cadaTiron, () => {
        this.salida.destino = (i + 1) / GUION.tirones;
        this.caja.temblor.velocidad = i % 2 ? 190 : -190;
      });
    }
    this.agendar(GUION.colgar, () => {
      this.fase = 'colgando';
      this.balanceo.velocidad = 75;
      this.invitar(INVITACIONES);
      alColgar();
    });
    this.arrancarReloj();
  }

  /** La persona jala: el papel resiste y se abre del lado de donde lo agarró. Devuelve si ya cedió. */
  jalar(dx: number, dy: number, lado: number): boolean {
    if (this.fase !== 'colgando') return false;
    clearTimeout(this.invitacion);
    const fuerza = Math.max(0, dy) + Math.abs(dx) * 0.4;
    const tension = Math.min(1, fuerza / JALON);
    const cede = 1 - Math.exp(-tension * 1.6);
    const acostado = this.medidas.ancho > this.medidas.alto;
    // Al centro también se abre por una esquina: el papel nunca se rasga parejo.
    const hacia = Math.abs(lado) < 0.3 ? (lado < 0 ? -0.6 : 0.6) : Math.sign(lado) * Math.max(0.6, Math.abs(lado));
    const giro = hacia * cede * (acostado ? 4.6 : 8.5);
    for (const resorte of Object.values(this.jalon)) resorte.tensar(620, 38);
    this.jalon.giro.destino = giro;
    this.jalon.x.destino = dx * 0.14;
    this.jalon.y.destino = this.mitadColgada() * Math.sin((Math.abs(giro) * Math.PI) / 180) + cede * 9;
    this.arrancarReloj();
    return tension >= 1;
  }

  /** Lo soltó antes de tiempo: el papel regresa a la ranura y se queda meciendo. */
  soltarJalon(): void {
    if (this.fase !== 'colgando') return;
    for (const resorte of Object.values(this.jalon)) {
      resorte.tensar(230, 11);
      resorte.destino = 0;
    }
    this.balanceo.velocidad += 40;
    this.invitar(INVITACIONES);
    this.arrancarReloj();
  }

  /** El mismo jalón, para quien usa el botón o el teclado. */
  jalarSolo(alCeder: () => void): void {
    this.jalar(0, JALON * 0.8, 0.8);
    this.agendar(0.32, alCeder);
    this.arrancarReloj();
  }

  /** Se desprendió: la taquilla se retira, el boleto llega al centro, se abre el abanico y cae el sello. */
  desprender(): void {
    if (this.fase !== 'colgando') return;
    clearTimeout(this.invitacion);
    const carta = this.cartas[this.activa];
    const pose = this.poseColgada();
    this.fase = 'abierto';
    this.agenda = [];
    carta.x.valor = pose.x;
    carta.y.valor = pose.y;
    carta.giro.valor = pose.giro;
    carta.escala.valor = ESCALA_COLGADO;
    carta.y.velocidad = 620;
    carta.giro.velocidad = pose.giro * 14;
    this.quitarTension();
    this.apuntar();

    this.caja.temblor.velocidad = 260;
    this.caja.y.velocidad = 160;
    this.agendar(0.16, () => {
      this.caja.y.destino = -this.medidas.boca * 2.2;
      this.caja.opacidad.destino = 0;
    });
    this.agendar(0.42, () => {
      this.abanico = true;
      this.apuntar();
    });
    this.agendar(1.1, () => {
      this.golpe.escala.fijar(2.6);
      this.golpe.escala.destino = 1;
      this.golpe.opacidad.destino = 1;
    });
    this.agendar(1.21, () => {
      carta.escala.velocidad = -1.1;
      carta.giro.velocidad = -22;
    });
    this.arrancarReloj();
  }

  /** Resultado final de inmediato, sin animar. */
  terminar(): void {
    this.reiniciar('abierto');
    this.apuntar();
    for (const carta of this.cartas) this.asentar(carta);
    this.pintar();
  }

  // ——— Abanico ———

  /** Cursor sobre el boleto, de -1 a 1. */
  inclinar(x: number, y: number): void {
    if (!this.movimiento.permiteInclinacion() || this.reverso || this.fase !== 'abierto') return this.enderezar();
    this.cursor.x.destino = limitar(x);
    this.cursor.y.destino = limitar(y);
    this.arrancarReloj();
  }

  enderezar(): void {
    this.cursor.x.destino = this.cursor.y.destino = 0;
    this.arrancarReloj();
  }

  /** Un vecino se levanta un poco bajo el cursor; -1 para ninguno. */
  asomar(indice: number): void {
    this.asomada = indice;
    this.apuntar();
    this.arrancarReloj();
  }

  voltear(reverso: boolean): void {
    this.reverso = reverso;
    this.enderezar();
    this.apuntar();
    this.arrancarReloj();
  }

  deslizar(avance: number): void {
    if (this.movimiento.reducido()) return;
    this.deslizado = avance;
    this.apuntar();
    this.arrancarReloj();
  }

  soltarDeslizado(): void {
    this.deslizado = null;
    this.apuntar();
    this.arrancarReloj();
  }

  /** El elegido sale del abanico por su lado, el del frente le abre paso, y se cruzan sin encimarse. */
  cambiar(indice: number, direccion: 1 | -1): void {
    this.concluirCambio();
    this.deslizado = null;
    this.asomada = -1;
    this.reverso = false;
    this.cursor.x.destino = this.cursor.y.destino = 0;
    this.abanico = true;
    this.cambio = { indice, direccion };
    if (this.movimiento.reducido()) {
      this.concluirCambio();
    } else {
      this.apuntar();
      this.cambio.cita = this.agendar(0.2, () => this.concluirCambio());
    }
    this.arrancarReloj();
  }

  private concluirCambio(): void {
    if (!this.cambio) return;
    const { indice, cita } = this.cambio;
    this.agenda = this.agenda.filter((otra) => otra !== cita);
    this.activa = indice;
    this.cambio = null;
    this.apuntar();
  }

  // ——— Interior ———

  private reiniciar(fase: Fase): void {
    clearTimeout(this.invitacion);
    this.fase = fase;
    this.agenda = [];
    this.cambio = null;
    this.deslizado = null;
    this.asomada = -1;
    this.activa = 0;
    this.reverso = false;
    this.abanico = true;
    this.cursor.x.fijar(0);
    this.cursor.y.fijar(0);
    this.quitarTension();
    this.salida.fijar(1);
    this.balanceo.fijar(0);
    this.caja.y.fijar(0);
    this.caja.temblor.fijar(0);
    this.caja.opacidad.fijar(0);
    this.luz.fijar(1);
    this.golpe.escala.fijar(1);
    this.golpe.opacidad.fijar(1);
  }

  private quitarTension(): void {
    for (const resorte of Object.values(this.jalon)) resorte.fijar(0);
    for (const puente of this.maquina.puentes) puente.roto = false;
  }

  private mitadColgada(): number {
    return (this.medidas.ancho * ESCALA_COLGADO) / 2;
  }

  /** Da un tironcito cada tanto para que se note que se puede jalar. */
  private invitar(veces: number): void {
    clearTimeout(this.invitacion);
    if (!veces) return;
    this.invitacion = setTimeout(() => {
      this.balanceo.velocidad += 55;
      this.arrancarReloj();
      this.invitar(veces - 1);
    }, 3600);
  }

  private agendar(espera: number, hacer: () => void): Cita {
    const cita = { cuando: this.reloj + espera, hacer };
    this.agenda.push(cita);
    return cita;
  }

  /** Decide a dónde va cada boleto; los resortes se encargan de llegar. */
  private apuntar(): void {
    const { ancho, alto } = this.medidas;
    const horizontal = ancho > alto;
    const total = this.cartas.length;
    this.cartas.forEach((carta, i) => {
      const distancia = medirDistancia(i, this.activa, total);
      const pose = this.abanico
        ? acomodar(distancia, horizontal, this.reverso)
        : { x: 0, y: 0, giro: 0, escala: distancia ? 0.9 : 1, opacidad: distancia ? 0 : 1 };
      // Dos boletos: se recorre un poco para que el par quede centrado.
      if (this.abanico && total === 2 && !this.reverso) pose.x -= horizontal ? 0.07 : 0.06;
      if (this.cambio?.indice === i) {
        pose.x = this.cambio.direccion * (horizontal ? 0.52 : 0.62);
        pose.giro = this.cambio.direccion * 7;
        pose.opacidad = 1;
      } else if (this.cambio && !distancia) {
        pose.x = -this.cambio.direccion * (horizontal ? 0.36 : 0.46);
        pose.giro = -this.cambio.direccion * 5;
      } else if (i === this.asomada && distancia) {
        pose.x += Math.sign(distancia) * 0.035;
        pose.y -= 0.05;
      }
      if (!distancia && this.deslizado !== null) {
        pose.x += this.deslizado / ancho;
        pose.giro += (this.deslizado / ancho) * 9;
      }
      const siguiendo = !distancia && this.deslizado !== null;
      carta.x.tensar(siguiendo ? 700 : this.cambio ? 230 : 150, siguiendo ? 46 : this.cambio ? 26 : 18);
      carta.x.destino = pose.x * ancho;
      carta.y.destino = pose.y * alto;
      carta.giro.destino = pose.giro;
      carta.escala.destino = pose.escala;
      carta.opacidad.destino = pose.opacidad;
      carta.angulo.destino = !distancia && this.reverso ? 180 : 0;
      carta.raiz.style.zIndex = String(20 - Math.abs(distancia) * 2 - (distancia < 0 ? 1 : 0));
    });
    if (this.movimiento.reducido()) this.cartas.forEach((carta) => this.asentar(carta));
  }

  private asentar(carta: Carta): void {
    for (const resorte of resortesDe(carta)) resorte.fijar(resorte.destino);
  }

  private arrancarReloj(): void {
    if (this.cuadro) return;
    if (this.movimiento.reducido()) {
      this.pintar();
      return;
    }
    this.anterior = 0;
    this.marcar(true);
    this.cuadro = requestAnimationFrame(this.avanzar);
  }

  /** Capas propias solo mientras algo se mueve: en reposo el navegador vuelve a dibujar nítido. */
  private marcar(moviendo: boolean): void {
    for (const carta of this.cartas) carta.raiz.style.willChange = moviendo ? 'transform' : '';
  }

  private readonly avanzar = (ahora: number): void => {
    this.cuadro = 0;
    const lapso = this.anterior ? Math.min(SALTO, Math.max(0, (ahora - this.anterior) / 1000)) : 1 / 60;
    this.anterior = ahora;
    this.reloj += lapso;
    const listos = this.agenda.filter((cita) => cita.cuando <= this.reloj);
    if (listos.length) {
      this.agenda = this.agenda.filter((cita) => cita.cuando > this.reloj);
      listos.forEach((cita) => cita.hacer());
    }
    let seMueve = this.agenda.length > 0;
    for (const resorte of this.todos()) seMueve = resorte.avanzar(lapso) || seMueve;
    this.pintar();
    if (seMueve) this.cuadro = requestAnimationFrame(this.avanzar);
    else this.marcar(false);
  };

  private *todos(): Generator<Resorte> {
    yield* [this.cursor.x, this.cursor.y, this.salida, this.balanceo, this.luz];
    yield* Object.values(this.jalon);
    yield* Object.values(this.caja);
    yield* Object.values(this.golpe);
    for (const carta of this.cartas) yield* resortesDe(carta);
  }

  private poseColgada(): { x: number; y: number; giro: number } {
    const { sala, alto, boca, tira } = this.medidas;
    const colgado = alto * ESCALA_COLGADO;
    return {
      x: this.jalon.x.valor,
      y: boca + tira + colgado / 2 - sala / 2 - this.porSalir() + this.jalon.y.valor,
      giro: this.jalon.giro.valor,
    };
  }

  /** Lo que falta por salir de la ranura, en píxeles */
  private porSalir(): number {
    return (1 - this.salida.valor) * (this.medidas.alto * ESCALA_COLGADO + this.medidas.tira);
  }

  private pintar(): void {
    this.cartas.forEach((carta, i) => this.pintarCarta(carta, i === this.activa));
    this.pintarMaquina();
  }

  private pintarCarta(carta: Carta, activa: boolean): void {
    const enRanura = activa && this.fase !== 'abierto';
    const pose = enRanura
      ? this.poseColgada()
      : { x: carta.x.valor, y: carta.y.valor, giro: carta.giro.valor };
    const escala = enRanura ? ESCALA_COLGADO : carta.escala.valor;
    const opacidad = Math.min(1, Math.max(0, carta.opacidad.valor));
    carta.raiz.style.transform = `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.giro.toFixed(3)}deg) scale(${escala.toFixed(4)})`;
    carta.raiz.style.opacity = opacidad.toFixed(3);
    carta.raiz.style.visibility = opacidad ? '' : 'hidden';
    // Antes del primer tirón ni su sombra debe asomarse por la ranura.
    carta.sombra.style.opacity = enRanura && this.salida.valor < 0.004 ? '0' : '';

    const x = activa ? this.cursor.x.valor : 0;
    const y = activa ? this.cursor.y.valor : 0;
    const angulo = carta.angulo.valor;
    const alzado = 1 + Math.sin((Math.min(180, Math.max(0, angulo)) / 180) * Math.PI) * 0.06;
    const mecido = enRanura ? this.balanceo.valor : 0;
    carta.eje.style.transform = mecido
      ? // Cuelga de su orilla de arriba: ahí está la bisagra.
        `perspective(1500px) translateY(-50%) rotateX(${mecido.toFixed(2)}deg) translateY(50%)`
      : !x && !y && !angulo
        ? ''
        : `perspective(1700px) rotateX(${(-y * INCLINACION).toFixed(2)}deg) rotateY(${(angulo + x * INCLINACION).toFixed(2)}deg) scale(${alzado.toFixed(4)})`;
    carta.capas.forEach((capa, n) => {
      capa.style.transform = x || y ? `translate(${(x * DESFASE[n]).toFixed(1)}px, ${(y * DESFASE[n]).toFixed(1)}px)` : '';
    });
    // Barniz: apagado de frente, se enciende y barre el papel conforme se inclina.
    carta.brillo.style.opacity = Math.min(1, Math.hypot(x, y) * 1.3).toFixed(3);
    carta.brillo.style.transform = `translate(${(x * 34).toFixed(2)}%, ${(y * 10).toFixed(2)}%)`;
    const visto = Math.abs(Math.cos((angulo * Math.PI) / 180));
    carta.sombra.style.transform = `translate(${(-x * 26).toFixed(1)}px, ${(12 - y * 22).toFixed(1)}px) scaleX(${visto.toFixed(3)})`;
    carta.sello.style.transform = activa ? `scale(${this.golpe.escala.valor.toFixed(3)})` : '';
    // Solo se lee en el del frente: aparece conforme el boleto llega al centro.
    const centrado = 1 - Math.abs(carta.x.valor) / (this.medidas.ancho * 0.15);
    carta.sello.style.opacity = limitarOpacidad(activa ? this.golpe.opacidad.valor * (centrado + 0.4) : 0);
  }

  private pintarMaquina(): void {
    const { raiz, luz, tira, puentes } = this.maquina;
    const { caja, jalon } = this;
    const visible = caja.opacidad.valor > 0;
    const mover = `translate(${caja.temblor.valor.toFixed(2)}px, ${caja.y.valor.toFixed(2)}px)`;
    raiz.style.transform = mover;
    raiz.style.opacity = limitarOpacidad(caja.opacidad.valor);
    raiz.style.visibility = visible ? '' : 'hidden';
    luz.style.opacity = limitarOpacidad(this.luz.valor);

    const papel = `translate(${caja.temblor.valor.toFixed(2)}px, ${(caja.y.valor - this.porSalir()).toFixed(2)}px)`;
    tira.style.transform = papel;
    tira.style.opacity = raiz.style.opacity;
    tira.style.visibility = raiz.style.visibility;
    const seno = Math.sin((jalon.giro.valor * Math.PI) / 180) * this.mitadColgada();
    const limite = this.medidas.alto * 0.045;
    for (const puente of puentes) {
      const abertura = Math.max(0, jalon.y.valor + seno * puente.lado);
      if (abertura > limite && !puente.roto) {
        puente.roto = true;
        caja.temblor.velocidad += 45;
      } else if (puente.roto && abertura < 2 && !jalon.giro.destino) {
        puente.roto = false;
      }
      puente.elemento.style.transform = `translateX(${(jalon.x.valor * 0.5).toFixed(1)}px) scaleY(${(1 + abertura / 4).toFixed(2)})`;
      puente.elemento.style.opacity = puente.roto || this.fase === 'abierto' ? '0' : '1';
    }
  }
}

function limitar(valor: number): number {
  return Math.max(-1, Math.min(1, valor));
}

function resortesDe(carta: Carta): Resorte[] {
  return [carta.x, carta.y, carta.giro, carta.escala, carta.opacidad, carta.angulo];
}

function limitarOpacidad(valor: number): string {
  return Math.min(1, Math.max(0, valor)).toFixed(3);
}
