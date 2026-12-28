import { AbstractControl, FormControl, FormGroup, ValidatorFn } from '@angular/forms';

export type FormularioComprador = FormGroup<{
  nombre: FormControl<string>;
  correo: FormControl<string>;
}>;

export const MAXIMO_NOMBRE = 150;
export const MAXIMO_CORREO = 254;

/** Pide algo antes y después de la arroba, y un dominio con punto. */
const CORREO = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

export function validarNombre(valor: string): string | null {
  const nombre = valor.trim();
  if (!nombre) return 'Escribe tu nombre.';
  if (nombre.length > MAXIMO_NOMBRE) return `Usa ${MAXIMO_NOMBRE} caracteres o menos.`;
  return null;
}

export function validarCorreo(valor: string): string | null {
  const correo = valor.trim();
  if (!correo) return 'Escribe tu correo: ahí llegarán tus boletos.';
  if (correo.length > MAXIMO_CORREO) return `Usa ${MAXIMO_CORREO} caracteres o menos.`;
  if (!CORREO.test(correo)) return 'Revisa el correo. Debe verse así: nombre@ejemplo.com';
  return null;
}

/** Convierte una validación de texto en un validador de Angular; el error lleva su mensaje. */
function comoValidador(validar: (valor: string) => string | null): ValidatorFn {
  return (control: AbstractControl<string>) => {
    const mensaje = validar(control.value);
    return mensaje ? { mensaje } : null;
  };
}

export function crearFormulario(): FormularioComprador {
  return new FormGroup({
    nombre: new FormControl('', { nonNullable: true, validators: comoValidador(validarNombre) }),
    correo: new FormControl('', { nonNullable: true, validators: comoValidador(validarCorreo) }),
  });
}

export interface ErroresServidor {
  nombre?: string;
  correo?: string;
  general?: string;
}

/** Pone cada mensaje de la API junto al campo del que habla. */
export function repartirErrores(mensajes: readonly string[]): ErroresServidor {
  const errores: ErroresServidor = {};
  for (const mensaje of mensajes) {
    const campo = /correo/i.test(mensaje) ? 'correo' : /nombre/i.test(mensaje) ? 'nombre' : 'general';
    errores[campo] = errores[campo] ? `${errores[campo]}. ${mensaje}` : mensaje;
  }
  return errores;
}
