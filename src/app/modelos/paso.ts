export const TIPOS_PASO = [
  'orden_apartada',
  'sesion_pago_creada',
  'aviso_recibido',
  'pago_confirmado',
  'boletos_generados',
  'correo_encolado',
  'correo_fallido',
  'correo_enviado',
  'orden_expirada',
] as const;

export type TipoPaso = (typeof TIPOS_PASO)[number];

/** Un paso de la bitácora de una orden. No trae nombres, correos ni códigos de boleto. */
export interface Paso {
  id: number;
  tipo: TipoPaso;
  intento: number | null;
  intentosTotales: number | null;
  /** null si no es una falla o si ya no quedan intentos */
  proximoIntentoEn: string | null;
  codigoError: string | null;
  simulado: boolean;
  creadoEn: string;
}
