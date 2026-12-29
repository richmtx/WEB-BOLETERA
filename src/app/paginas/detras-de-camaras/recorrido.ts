import { Paso, TipoPaso } from '../../modelos/paso';

export type ClaveEstacion = 'apartado' | 'pago' | 'aviso' | 'cola' | 'boletos' | 'correo';

/**
 * - activa: el viaje ya llegó a la puerta, pero falta que termine
 * - averiada: falló y se va a reintentar; detenida: ya no quedan intentos
 * - cerrada: la orden venció antes de llegar
 */
export type EstadoEstacion = 'pendiente' | 'activa' | 'lista' | 'averiada' | 'detenida' | 'cerrada';

export interface Estacion {
  clave: ClaveEstacion;
  estado: EstadoEstacion;
  /** El paso que la define; null si no ha llegado o si no quedó registrado */
  paso: Paso | null;
  /** Milisegundos reales desde la estación anterior */
  lapso: number | null;
}

export interface Averia {
  /** Cuántas veces ha fallado en total */
  fallas: number;
  ultima: Paso;
  /** Milisegundos hasta el siguiente intento, contados desde la falla; null si ya no habrá */
  espera: number | null;
  /** Milisegundos desde la primera falla hasta la entrega; null si no se ha entregado */
  recuperadaEn: number | null;
}

export type Fin = 'entregado' | 'detenido' | 'vencida' | null;

export interface Recorrido {
  estaciones: Estacion[];
  /** Última estación a la que llegó el viaje; -1 si no ha empezado */
  ultima: number;
  averia: Averia | null;
  fin: Fin;
}

/** Qué paso marca la llegada a cada estación, en el orden del viaje. */
const LLEGADAS: readonly (readonly [ClaveEstacion, readonly TipoPaso[]])[] = [
  ['apartado', ['orden_apartada']],
  ['pago', ['sesion_pago_creada']],
  ['aviso', ['aviso_recibido']],
  ['cola', ['pago_confirmado']],
  ['boletos', ['boletos_generados']],
  ['correo', ['correo_enviado', 'correo_fallido', 'correo_encolado']],
];

/** Junta por id y ordena por id. Si no hay nada nuevo devuelve la misma lista. */
export function juntarPasos(guardados: readonly Paso[], recibidos: readonly Paso[]): readonly Paso[] {
  const porId = new Map(guardados.map((paso) => [paso.id, paso]));
  for (const paso of recibidos) if (!porId.has(paso.id)) porId.set(paso.id, paso);
  if (porId.size === guardados.length) return guardados;
  return [...porId.values()].sort((a, b) => a.id - b.id);
}

export function medirLapso(desde: Paso, hasta: Paso): number {
  return Math.max(0, Date.parse(hasta.creadoEn) - Date.parse(desde.creadoEn));
}

export function leerRecorrido(pasos: readonly Paso[]): Recorrido {
  const buscar = (tipo: TipoPaso) => pasos.filter((paso) => paso.tipo === tipo).at(-1) ?? null;
  const llegadas = LLEGADAS.map(([clave, tipos]) => {
    const paso = tipos.reduce<Paso | null>((hallado, tipo) => hallado ?? buscar(tipo), null);
    return { clave, paso };
  });
  const fin = deducirFin(pasos);
  // Un aviso que llega después del vencimiento se rechaza: el viaje no avanza.
  const vigentes = fin === 'vencida' ? llegadas.slice(0, 2) : llegadas;
  const ultima = vigentes.map(({ paso }) => !!paso).lastIndexOf(true);

  let anterior: Paso | null = null;
  const estaciones = llegadas.map(({ clave, paso }, i): Estacion => {
    const llegada = i <= ultima ? paso : null;
    const lapso = llegada && anterior ? medirLapso(anterior, llegada) : null;
    anterior = llegada ?? anterior;
    return { clave, paso: llegada, lapso, estado: deducirEstado(i, ultima, llegada, fin) };
  });
  return { estaciones, ultima, averia: leerAveria(pasos), fin };
}

function deducirEstado(i: number, ultima: number, paso: Paso | null, fin: Fin): EstadoEstacion {
  if (fin === 'vencida') return i === 0 ? 'lista' : 'cerrada';
  if (i < ultima) return 'lista';
  if (i > ultima) return ultima >= 0 && i === ultima + 1 && !faltaPagar(ultima) ? 'activa' : 'pendiente';
  switch (paso?.tipo) {
    // Abrir la página de Stripe no es haber pagado: eso lo dice el aviso.
    case 'sesion_pago_creada':
    case 'correo_encolado':
      return 'activa';
    case 'correo_fallido':
      return paso.proximoIntentoEn ? 'averiada' : 'detenida';
    default:
      return 'lista';
  }
}

function faltaPagar(ultima: number): boolean {
  return LLEGADAS[ultima][0] === 'pago';
}

function deducirFin(pasos: readonly Paso[]): Fin {
  if (pasos.some(({ tipo }) => tipo === 'correo_enviado')) return 'entregado';
  if (pasos.some(({ tipo }) => tipo === 'orden_expirada')) return 'vencida';
  const falla = pasos.filter(({ tipo }) => tipo === 'correo_fallido').at(-1);
  return falla && !falla.proximoIntentoEn ? 'detenido' : null;
}

function leerAveria(pasos: readonly Paso[]): Averia | null {
  const fallas = pasos.filter(({ tipo }) => tipo === 'correo_fallido');
  const ultima = fallas.at(-1);
  if (!ultima) return null;
  const envio = pasos.find(({ tipo }) => tipo === 'correo_enviado');
  return {
    fallas: fallas.length,
    ultima,
    espera: medirEspera(ultima),
    recuperadaEn: envio ? medirLapso(fallas[0], envio) : null,
  };
}

/** Sale de dos horas de la misma API, así que el reloj de este equipo no importa. */
export function medirEspera({ proximoIntentoEn, creadoEn }: Paso): number | null {
  return proximoIntentoEn ? Math.max(0, Date.parse(proximoIntentoEn) - Date.parse(creadoEn)) : null;
}
