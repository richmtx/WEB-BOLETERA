import { computed, DestroyRef, DOCUMENT, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { Paso } from '../../modelos/paso';
import { CanalPasos } from './canal-pasos';
import { leerRecorrido, medirEspera } from './recorrido';

/** Cuánto se queda en pantalla cada paso, en milisegundos */
export const RITMO = { historial: 650, normal: 950, repetido: 1300, fallaRepetida: 2300 } as const;
/** En una repetición, cualquier espera se cuenta en este tiempo */
const ESPERA_ACORTADA = 1900;
const REFRESCO_ACORTADO = 80;

interface Cuenta {
  inicio: number;
  /** Lo que de verdad dura la espera */
  real: number;
  /** Lo que tarda en pantalla: igual a la real, salvo en una repetición */
  enPantalla: number;
}

/**
 * Pone los pasos en fila y los muestra a un ritmo que se entiende, aunque en la realidad varios
 * ocurran en el mismo instante. También lleva la cuenta regresiva. Con la pestaña oculta se detiene.
 */
@Injectable()
export class Reproductor {
  private readonly canal = inject(CanalPasos);
  private readonly documento = inject(DOCUMENT);

  private readonly mostrados = signal(0);
  private readonly ocupado = signal(false);
  private readonly _oculta = signal(this.documento.hidden);
  private readonly _repitiendo = signal(false);
  private readonly _ritmo = signal<number>(RITMO.normal);
  private readonly cuenta = signal<Cuenta | null>(null);
  private readonly _restante = signal<number | null>(null);

  readonly oculta = this._oculta.asReadonly();
  readonly repitiendo = this._repitiendo.asReadonly();
  readonly ritmo = this._ritmo.asReadonly();
  /** Milisegundos hasta el próximo intento; null si no hay ninguno en espera */
  readonly restante = this._restante.asReadonly();
  readonly visibles = computed(() => this.canal.pasos().slice(0, this.mostrados()));
  readonly alDia = computed(() => this.mostrados() >= this.canal.pasos().length);
  readonly recorrido = computed(() => leerRecorrido(this.visibles()));
  readonly puedeRepetir = computed(
    () => !this._repitiendo() && this.alDia() && !!this.recorrido().fin && this.canal.pasos().length > 1,
  );

  private turno?: ReturnType<typeof setTimeout>;

  constructor() {
    fromEvent(this.documento, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this._oculta.set(this.documento.hidden));

    effect(() => {
      if (this._oculta()) {
        clearTimeout(this.turno);
        this.ocupado.set(false);
        return;
      }
      if (this.ocupado()) return;
      const siguiente = this.canal.pasos()[this.mostrados()];
      if (siguiente) untracked(() => this.mostrar(siguiente));
      else if (this._repitiendo()) untracked(() => this.volverAlPresente());
    });

    effect((alLimpiar) => {
      const cuenta = this.cuenta();
      if (!cuenta || this._oculta()) return;
      let tic: ReturnType<typeof setTimeout>;
      const contar = () => {
        const restante = calcularRestante(cuenta, Date.now());
        this._restante.set(restante);
        if (!restante) return;
        const acortada = cuenta.enPantalla !== cuenta.real;
        tic = setTimeout(contar, acortada ? REFRESCO_ACORTADO : restante % 1000 || 1000);
      };
      untracked(contar);
      alLimpiar(() => clearTimeout(tic));
    });

    inject(DestroyRef).onDestroy(() => clearTimeout(this.turno));
  }

  /** Vuelve a contar los pasos que ya se tienen. No le pide nada a la API. */
  repetir(): void {
    if (!this.puedeRepetir()) return;
    this._repitiendo.set(true);
    this.reiniciar();
  }

  terminarRepeticion(): void {
    if (!this._repitiendo()) return;
    this.mostrados.set(this.canal.pasos().length);
    clearTimeout(this.turno);
    this.ocupado.set(false);
    this.volverAlPresente();
  }

  reiniciar(): void {
    clearTimeout(this.turno);
    this.cuenta.set(null);
    this._restante.set(null);
    this.mostrados.set(0);
    this.ocupado.set(false);
  }

  private mostrar(paso: Paso): void {
    const ritmo = this.elegirRitmo(paso);
    this._ritmo.set(ritmo);
    this.mostrados.update((cuantos) => cuantos + 1);
    this.contarDesde(paso, this._repitiendo());
    this.ocupado.set(true);
    this.turno = setTimeout(() => this.ocupado.set(false), ritmo);
  }

  private elegirRitmo(paso: Paso): number {
    if (this._repitiendo()) return medirEspera(paso) === null ? RITMO.repetido : RITMO.fallaRepetida;
    return this.canal.esHistorial(paso) ? RITMO.historial : RITMO.normal;
  }

  private contarDesde(paso: Paso, acortada: boolean): void {
    const real = medirEspera(paso);
    this._restante.set(null);
    if (real === null) this.cuenta.set(null);
    else if (acortada) this.cuenta.set({ inicio: Date.now(), real, enPantalla: ESPERA_ACORTADA });
    else this.cuenta.set({ inicio: this.canal.limiteDe(paso) - real, real, enPantalla: real });
  }

  /** Si el correo sigue esperando un intento, la cuenta vuelve a ser la verdadera. */
  private volverAlPresente(): void {
    this._repitiendo.set(false);
    const ultimo = this.canal.pasos().at(-1);
    if (ultimo) this.contarDesde(ultimo, false);
  }
}

export function calcularRestante({ inicio, real, enPantalla }: Cuenta, ahora: number): number {
  if (!enPantalla) return 0;
  return Math.round(Math.max(0, Math.min(1, 1 - (ahora - inicio) / enPantalla)) * real);
}
