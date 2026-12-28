import { Evento } from '../modelos/evento';
import { crearAzar } from './azar';
import type { DisenoCartel, Tinta } from './diseno-cartel';

export interface Boleto {
  tinta: Tinta;
  letra: Tinta;
  /** Desorden con el que cayó en la pila */
  giro: number;
  x: number;
}

/** Tinta de letra con contraste AA sobre cada color. */
export function elegirLetra(fondo: Tinta): Tinta {
  return fondo === 'negro' || fondo === 'azul' ? 'papel' : 'negro';
}

/** Tintas del cartel, sin la del bloque donde se apoya la pila, para que los boletos resalten. */
export function elegirTintas(diseno: DisenoCartel): Tinta[] {
  const formas = diseno.capas.flatMap((capa) => capa.formas.map((forma) => forma.tinta));
  const tintas = new Set<Tinta>([diseno.fondo, ...formas, 'papel']);
  tintas.delete(diseno.panel);
  tintas.delete('negro');
  return [...tintas];
}

/** Boletos de la pila, de abajo hacia arriba. El mismo evento da siempre la misma pila. */
export function apilarBoletos(evento: Pick<Evento, 'id'>, diseno: DisenoCartel, cantidad: number): Boleto[] {
  const azar = crearAzar(evento.id + 7919);
  const tintas = elegirTintas(diseno);
  return Array.from({ length: cantidad }, (_, i) => {
    const tinta = tintas[i % tintas.length];
    const lado = i % 2 ? 1 : -1;
    return {
      tinta,
      letra: elegirLetra(tinta),
      giro: Math.round(lado * azar.entre(0.8, 5) * 10) / 10,
      x: Math.round(azar.entre(-10, 10)),
    };
  });
}
