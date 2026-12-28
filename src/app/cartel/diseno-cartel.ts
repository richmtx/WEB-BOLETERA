import { Evento } from '../modelos/evento';
import { Azar, crearAzar } from './azar';
import { dibujarBoleros } from './familias/boleros';
import { dibujarComedia } from './familias/comedia';
import { dibujarConferencia } from './familias/conferencia';
import { dibujarFestival } from './familias/festival';
import { dibujarGeneral } from './familias/general';
import { dibujarRock } from './familias/rock';
import { dibujarTeatro } from './familias/teatro';
import { deducirTipo, TipoEvento } from './tipo-evento';
import { Punto } from './trazos';

export type Tinta = 'negro' | 'papel' | 'bermellon' | 'amarillo' | 'azul' | 'rosa' | 'turquesa';

export interface Forma {
  d: string;
  tinta: Tinta;
  /** Si existe, la forma es una línea de este grosor en vez de una mancha */
  trazo?: number;
}

/** Una pasada de tinta. Se encima con multiply, salvo que sea opaca. */
export interface Capa {
  opaca: boolean;
  formas: Forma[];
}

/** Dibujo sobre un lienzo de 400 × 600; el motivo vive en el cuadro central. */
export interface Dibujo {
  fondo: Tinta;
  /** Color del bloque donde va el texto */
  panel: Tinta;
  capas: [Capa, Capa, Capa];
  /** Orilla recortada del bloque de texto: avance (0-1) y hondura (0-1) */
  corte: Punto[];
}

export interface DisenoCartel extends Dibujo {
  tipo: TipoEvento;
  /** Inclinación con la que quedó pegado, en grados */
  giro: number;
  fechaALaDerecha: boolean;
}

const FAMILIAS: Record<TipoEvento, (azar: Azar) => Dibujo> = {
  rock: dibujarRock,
  boleros: dibujarBoleros,
  teatro: dibujarTeatro,
  comedia: dibujarComedia,
  festival: dibujarFestival,
  conferencia: dibujarConferencia,
  general: dibujarGeneral,
};

export function disenarCartel(evento: Pick<Evento, 'id' | 'nombre' | 'descripcion'>): DisenoCartel {
  const tipo = deducirTipo(evento.nombre, evento.descripcion);
  const azar = crearAzar(evento.id);
  const giro = Math.round(azar.entre(-1.3, 1.3) * 100) / 100;
  const fechaALaDerecha = azar.elegir([true, false]);
  return { tipo, giro, fechaALaDerecha, ...FAMILIAS[tipo](azar) };
}

/** Polígonos CSS del recorte: orilla superior (cartel vertical) e izquierda (ancho). */
export function crearRecortes(corte: readonly Punto[]): { arriba: string; izquierda: string } {
  const pct = (valor: number) => `${Math.round(valor * 1000) / 10}%`;
  const hondo = (valor: number) => `calc(var(--hondo) * ${Math.round(valor * 100) / 100})`;
  const arriba = corte.map(([avance, hondura]) => `${pct(avance)} ${hondo(hondura)}`);
  const izquierda = corte.map(([avance, hondura]) => `${hondo(hondura)} ${pct(avance)}`);
  return {
    arriba: `polygon(${[...arriba, '100% 100%', '0% 100%'].join(', ')})`,
    izquierda: `polygon(${[...izquierda, '100% 100%', '100% 0%'].join(', ')})`,
  };
}
