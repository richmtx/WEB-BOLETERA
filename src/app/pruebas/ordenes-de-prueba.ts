import { Orden } from '../modelos/orden';

export function crearOrden(cambios: Partial<Orden> = {}): Orden {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    eventoId: 1,
    nombreComprador: 'Persona de Prueba',
    correoComprador: 'prueba@example.com',
    cantidad: 2,
    precioUnitarioCentavos: 65000,
    totalCentavos: 130000,
    estado: 'pendiente',
    expiraEn: new Date(Date.now() + 15 * 60_000).toISOString(),
    fallasCorreoSimuladas: 0,
    creadoEn: '2026-12-28T00:00:00.000Z',
    actualizadoEn: '2026-12-28T00:00:00.000Z',
    ...cambios,
  };
}
