import { HttpErrorResponse } from '@angular/common/http';

export type ClaseError = 'invalido' | 'no-existe' | 'conflicto' | 'sin-respuesta' | 'otro';

/** Un error sin código HTTP (red caída o tiempo agotado) es "sin-respuesta". */
export function clasificarError(error: unknown): ClaseError {
  if (!(error instanceof HttpErrorResponse) || error.status === 0) return 'sin-respuesta';
  switch (error.status) {
    case 400:
      return 'invalido';
    case 404:
      return 'no-existe';
    case 409:
      return 'conflicto';
    default:
      return 'otro';
  }
}

/** La API manda "message" como texto o como lista: siempre devuelve una lista. */
export function leerMensajes(error: unknown): string[] {
  if (!(error instanceof HttpErrorResponse)) return [];
  const mensaje: unknown = (error.error as { message?: unknown } | null)?.message;
  const lista = Array.isArray(mensaje) ? mensaje : [mensaje];
  return lista.filter((texto): texto is string => typeof texto === 'string' && !!texto.trim());
}
