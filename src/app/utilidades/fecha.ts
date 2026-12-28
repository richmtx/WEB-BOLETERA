const ZONA = 'America/Mexico_City';

const piezas = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONA,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const completa = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONA,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export interface FechaCartel {
  diaSemana: string;
  dia: string;
  mes: string;
  anio: string;
  hora: string;
  /** "domingo, 17 de enero de 2027" */
  larga: string;
  /** Texto corrido para lectores de pantalla */
  completa: string;
}

export function formatearFecha(iso: string): FechaCartel {
  const fecha = new Date(iso);
  const pieza: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const { type, value } of piezas.formatToParts(fecha)) {
    pieza[type] = value.replace('.', '');
  }
  const hora = `${pieza.hour}:${pieza.minute}\u00a0h`;
  const larga = completa.format(fecha);
  return {
    diaSemana: pieza.weekday ?? '',
    dia: pieza.day ?? '',
    mes: pieza.month ?? '',
    anio: pieza.year ?? '',
    hora,
    larga,
    completa: `${larga}, ${hora}`,
  };
}
