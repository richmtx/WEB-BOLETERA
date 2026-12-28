import { Component, ElementRef, inject, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ErroresServidor, FormularioComprador } from './validaciones';

/** Datos de quien compra. Los valores viven en la página y nunca se guardan en el navegador. */
@Component({
  selector: 'app-formulario-compra',
  imports: [ReactiveFormsModule],
  styleUrl: './formulario-compra.scss',
  template: `
    <form [formGroup]="formulario()" (ngSubmit)="revisar()" novalidate>
      <div class="campo">
        <label for="nombre">Tu nombre</label>
        <input
          id="nombre"
          type="text"
          autocomplete="name"
          formControlName="nombre"
          [readonly]="fase() !== 'libre'"
          [attr.aria-invalid]="!!errorDe('nombre')"
          [attr.aria-describedby]="errorDe('nombre') ? 'error-nombre' : null"
        />
        @if (errorDe('nombre'); as mensaje) {
          <p class="error" id="error-nombre" role="alert">{{ mensaje }}</p>
        }
      </div>
      <div class="campo">
        <label for="correo">Tu correo</label>
        <input
          id="correo"
          type="email"
          autocomplete="email"
          autocapitalize="none"
          spellcheck="false"
          formControlName="correo"
          [readonly]="fase() !== 'libre'"
          [attr.aria-invalid]="!!errorDe('correo')"
          [attr.aria-describedby]="errorDe('correo') ? 'error-correo' : null"
        />
        @if (errorDe('correo'); as mensaje) {
          <p class="error" id="error-correo" role="alert">{{ mensaje }}</p>
        }
      </div>
      @if (errores().general; as mensaje) {
        <p class="error" role="alert">{{ mensaje }}</p>
      }
      <div class="cierre">
        <p class="total">
          <span>Total</span>
          <strong>{{ total() }} <small>MXN</small></strong>
        </p>
        <button type="submit" [attr.aria-disabled]="fase() !== 'libre'">
          @switch (fase()) {
            @case ('enviando') {
              Apartando…
            }
            @case ('apartado') {
              Apartados
            }
            @default {
              Apartar boletos
            }
          }
        </button>
      </div>
    </form>
  `,
})
export class FormularioCompra {
  readonly formulario = input.required<FormularioComprador>();
  readonly errores = input<ErroresServidor>({});
  readonly fase = input<'libre' | 'enviando' | 'apartado'>('libre');
  readonly total = input.required<string>();
  readonly enviar = output<void>();

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Primero lo que se puede corregir aquí; después lo que dijo la API. */
  protected errorDe(campo: 'nombre' | 'correo'): string | null {
    const control: FormControl<string> = this.formulario().controls[campo];
    if (control.invalid) return control.touched ? (control.errors?.['mensaje'] as string) : null;
    return this.errores()[campo] ?? null;
  }

  protected revisar(): void {
    if (this.fase() !== 'libre') return;
    const formulario = this.formulario();
    if (formulario.valid) {
      this.enviar.emit();
      return;
    }
    formulario.markAllAsTouched();
    const primero = formulario.controls.nombre.invalid ? 'nombre' : 'correo';
    this.elemento.querySelector<HTMLInputElement>(`#${primero}`)?.focus();
  }
}
