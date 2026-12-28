export interface Evento {
  id: number;
  nombre: string;
  descripcion: string;
  /** "Recinto, Ciudad, Estado" */
  lugar: string;
  /** Fecha ISO en UTC */
  fecha: string;
  precioCentavos: number;
  boletosDisponibles: number;
  creadoEn: string;
  actualizadoEn: string;
}
