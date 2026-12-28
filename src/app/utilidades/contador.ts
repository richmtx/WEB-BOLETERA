const MINUTO = 60_000;

export type Urgencia = 'normal' | 'amarillo' | 'rojo' | 'cero';

/** Milisegundos hasta la hora límite; nunca es negativo. */
export function calcularRestante(expiraEn: string, ahora: number): number {
  return Math.max(0, Date.parse(expiraEn) - ahora);
}

/** 272000 → "04:32" */
export function formatearRestante(restante: number): string {
  const segundos = Math.ceil(restante / 1000);
  const dos = (valor: number) => String(valor).padStart(2, '0');
  return `${dos(Math.floor(segundos / 60))}:${dos(segundos % 60)}`;
}

/** Amarillo en los últimos 5 minutos y rojo en el último. */
export function calcularUrgencia(restante: number): Urgencia {
  if (restante <= 0) return 'cero';
  if (restante <= MINUTO) return 'rojo';
  return restante <= 5 * MINUTO ? 'amarillo' : 'normal';
}
