import { Paso, TipoPaso } from '../modelos/paso';

const INICIO = Date.parse('2026-12-29T03:31:00.000Z');

/** Un paso "ms" milisegundos después de apartar. */
export function crearPaso(id: number, tipo: TipoPaso, ms: number, cambios: Partial<Paso> = {}): Paso {
  return {
    id,
    tipo,
    intento: null,
    intentosTotales: null,
    proximoIntentoEn: null,
    codigoError: null,
    simulado: false,
    creadoEn: new Date(INICIO + ms).toISOString(),
    ...cambios,
  };
}

/** espera en null: ya no quedan intentos */
export function crearFalla(id: number, intento: number, ms: number, espera: number | null, simulado = true): Paso {
  return crearPaso(id, 'correo_fallido', ms, {
    intento,
    intentosTotales: 8,
    proximoIntentoEn: espera === null ? null : new Date(INICIO + ms + espera).toISOString(),
    codigoError: simulado ? 'FALLA_SIMULADA' : 'ECONNREFUSED',
    simulado,
  });
}

/** Hasta que el correo entra a su cola. Los ids no son consecutivos, como en la API. */
export const COMPRA: readonly Paso[] = [
  crearPaso(31, 'orden_apartada', 0),
  crearPaso(34, 'sesion_pago_creada', 8_200),
  crearPaso(35, 'aviso_recibido', 41_000),
  crearPaso(39, 'pago_confirmado', 41_244),
  crearPaso(40, 'boletos_generados', 41_246),
  crearPaso(41, 'correo_encolado', 41_262),
];
