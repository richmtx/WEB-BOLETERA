import { Orden } from '../../modelos/orden';

/**
 * Lo que ve la persona:
 * - pendiente: puede pagar
 * - confirmando / sin-confirmar: volvió de Stripe y la API todavía no registra el pago
 * - venciendo / sin-cierre: se acabó el tiempo y la API todavía no cierra la orden
 */
export type VistaOrden =
  | 'pendiente'
  | 'confirmando'
  | 'sin-confirmar'
  | 'venciendo'
  | 'sin-cierre'
  | 'cancelada'
  | 'pagada';

export interface Contexto {
  /** Valor de ?pago= en la URL. Solo cambia la espera, nunca el resultado. */
  pago: string | undefined;
  ahora: number;
  /** Ya se consultó todo el plazo sin que la orden cambiara */
  esperaAgotada: boolean;
}

/** La orden manda: "pagada" y "cancelada" solo salen de su estado. */
export function deducirVista(
  orden: Pick<Orden, 'estado' | 'expiraEn'>,
  { pago, ahora, esperaAgotada }: Contexto,
): VistaOrden {
  if (orden.estado !== 'pendiente') return orden.estado;
  if (pago === 'exitoso') return esperaAgotada ? 'sin-confirmar' : 'confirmando';
  if (orden.expiraEn && Date.parse(orden.expiraEn) <= ahora) {
    return esperaAgotada ? 'sin-cierre' : 'venciendo';
  }
  return 'pendiente';
}

/** Cuánto tiempo se consulta la orden en cada espera, en milisegundos. */
export const PLAZOS: Partial<Record<VistaOrden, number>> = {
  confirmando: 60_000,
  venciendo: 30_000,
};

export const TITULOS: Record<VistaOrden, string> = {
  pendiente: 'Tus boletos están apartados',
  confirmando: 'Confirmando tu pago',
  'sin-confirmar': 'Tu pago sigue sin confirmarse',
  venciendo: 'Se acabó el tiempo',
  'sin-cierre': 'Seguimos revisando tu orden',
  cancelada: 'Tu apartado venció',
  pagada: 'Pago confirmado',
};
