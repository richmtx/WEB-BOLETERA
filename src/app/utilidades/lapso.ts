const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;
const HORA = 60 * MINUTO;

const reloj = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** 244 → "244 ms", 35400 → "35.4 s", 125000 → "2 min 5 s" */
export function formatearLapso(ms: number): string {
  if (ms < SEGUNDO) return `${Math.round(ms)}\u00a0ms`;
  // Se trunca para no llegar a "60 s".
  if (ms < MINUTO) return `${Math.floor(ms / 100) / 10}\u00a0s`;
  const [mayor, menor, unidades] =
    ms < HORA ? [MINUTO, SEGUNDO, ['min', 's']] : [HORA, MINUTO, ['h', 'min']];
  const resto = Math.floor((ms % mayor) / menor);
  const entero = `${Math.floor(ms / mayor)}\u00a0${unidades[0]}`;
  return resto ? `${entero} ${resto}\u00a0${unidades[1]}` : entero;
}

/** "21:31:50" en la hora del centro de México */
export function formatearHora(iso: string): string {
  return reloj.format(new Date(iso));
}

/** "21:31:50.592" */
export function formatearHoraExacta(iso: string): string {
  return `${formatearHora(iso)}.${String(new Date(iso).getUTCMilliseconds()).padStart(3, '0')}`;
}
