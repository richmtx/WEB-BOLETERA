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
