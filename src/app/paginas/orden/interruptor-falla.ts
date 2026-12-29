import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Orden } from '../../modelos/orden';
import { ServicioOrdenes } from '../../servicios/servicio-ordenes';
import { clasificarError } from '../../utilidades/errores-api';

const FALLAS = 3;

/** Para la demostración: hace que los primeros intentos del correo fallen a propósito. */
@Component({
  selector: 'app-interruptor-falla',
  template: `
    @if (disponible()) {
      <button
        type="button"
        role="switch"
        aria-describedby="explica-falla"
        [attr.aria-checked]="encendido()"
        [attr.aria-disabled]="enviando()"
        (click)="cambiar()"
      >
        <span class="carril" aria-hidden="true"><i></i></span>
        Simular una falla del correo
      </button>
      <p id="explica-falla">
        Es una demostración: el correo falla {{ fallas }} veces y se recupera solo. Tu pago no se afecta.
      </p>
      <p class="problema" role="alert">{{ problema() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: var(--espacio-3);
      min-height: 2.75rem;
      padding: 0;
      border: 0;
      color: inherit;
      background: none;
      font: 700 1rem / 1.2 var(--letra-datos);
      text-align: left;
      cursor: pointer;
      touch-action: manipulation;
    }
    [aria-disabled='true'] {
      cursor: progress;
    }
    .carril {
      flex: none;
      width: 3rem;
      height: 1.6rem;
      padding: 0.2rem;
      box-shadow: inset 0 0 0 3px currentColor;
    }
    i {
      display: block;
      width: 1.2rem;
      height: 1.2rem;
      background: currentColor;
      transform: scale(0.6);
      transition: transform var(--tiempo-toque) var(--curva-salida);
    }
    [aria-checked='true'] i {
      transform: translateX(1.4rem);
    }
    p {
      max-width: 46ch;
      font-size: 1rem;
      line-height: 1.4;
    }
    .problema:empty {
      display: none;
    }
    .problema {
      font-weight: 700;
    }
  `,
})
export class InterruptorFalla {
  private readonly ordenes = inject(ServicioOrdenes);
  private readonly destruir = inject(DestroyRef);

  readonly orden = input.required<Orden>();
  /** La API aceptó el cambio */
  readonly cambio = output<number>();
  /** La orden ya no está pendiente: hay que volver a consultarla */
  readonly caduco = output<void>();

  protected readonly fallas = FALLAS;
  protected readonly disponible = signal(true);
  protected readonly enviando = signal(false);
  protected readonly problema = signal('');
  protected readonly encendido = computed(() => this.orden().fallasCorreoSimuladas > 0);

  protected cambiar(): void {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.problema.set('');
    this.ordenes
      .simularFallas(this.orden().id, this.encendido() ? 0 : FALLAS)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: ({ cantidad }) => {
          this.enviando.set(false);
          this.cambio.emit(cantidad);
        },
        error: (error: unknown) => {
          this.enviando.set(false);
          switch (clasificarError(error)) {
            case 'no-existe': // La API no está en modo demo.
              this.disponible.set(false);
              return;
            case 'conflicto':
              this.caduco.emit();
              return;
            default:
              this.problema.set('No se pudo cambiar. Intenta de nuevo.');
          }
        },
      });
  }
}
