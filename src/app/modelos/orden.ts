export type EstadoOrden = 'pendiente' | 'pagada' | 'cancelada';

export interface Orden {
  id: string;
  eventoId: number;
  nombreComprador: string;
  correoComprador: string;
  cantidad: number;
  precioUnitarioCentavos: number;
  totalCentavos: number;
  estado: EstadoOrden;
  /** Hora límite para pagar. Las órdenes antiguas no tienen. */
  expiraEn: string | null;
  /** Cuántos intentos del correo fallarán a propósito, para la demostración */
  fallasCorreoSimuladas: number;
  creadoEn: string;
  actualizadoEn: string;
}

/** Lo único que acepta POST /ordenes. */
export interface DatosOrden {
  eventoId: number;
  nombreComprador: string;
  correoComprador: string;
  cantidad: number;
}

/** Cada boleto de una orden pagada. El código es lo que se lee en la entrada. */
export interface BoletoEmitido {
  numero: number;
  codigo: string;
}
