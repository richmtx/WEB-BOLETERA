import { Evento } from '../modelos/evento';

export function crearEvento(cambios: Partial<Evento> = {}): Evento {
  return {
    id: 1,
    nombre: 'Noche cualquiera',
    descripcion: '',
    lugar: 'Foro Jacaranda, Ciudad de México',
    fecha: '2027-01-18T02:30:00.000Z',
    precioCentavos: 65000,
    boletosDisponibles: 100,
    creadoEn: '2026-12-28T00:00:00.000Z',
    actualizadoEn: '2026-12-28T00:00:00.000Z',
    ...cambios,
  };
}
