import { Evento } from '../modelos/evento';
import { obtenerCiudad, obtenerRecinto } from './lugar';
import { normalizar } from './texto';

export interface Filtros {
  texto: string;
  ciudad: string;
}

/** Solo eventos futuros, sin alterar el orden recibido. */
export function soloFuturos(eventos: readonly Evento[], ahora: Date): Evento[] {
  return eventos.filter((evento) => Date.parse(evento.fecha) > ahora.getTime());
}

/** Busca en nombre y recinto, y filtra por ciudad; ignora mayúsculas y acentos. */
export function filtrarEventos(eventos: readonly Evento[], filtros: Filtros): Evento[] {
  const texto = normalizar(filtros.texto);
  const ciudad = normalizar(filtros.ciudad);
  return eventos.filter((evento) => {
    const coincideTexto =
      !texto ||
      normalizar(evento.nombre).includes(texto) ||
      normalizar(obtenerRecinto(evento.lugar)).includes(texto);
    const coincideCiudad = !ciudad || normalizar(obtenerCiudad(evento.lugar)) === ciudad;
    return coincideTexto && coincideCiudad;
  });
}

/** Ciudades sin repetir, en orden alfabético. */
export function listarCiudades(eventos: readonly Evento[]): string[] {
  const porClave = new Map<string, string>();
  for (const evento of eventos) {
    const ciudad = obtenerCiudad(evento.lugar);
    const clave = normalizar(ciudad);
    if (clave && !porClave.has(clave)) porClave.set(clave, ciudad);
  }
  return [...porClave.values()].sort((a, b) => a.localeCompare(b, 'es'));
}
