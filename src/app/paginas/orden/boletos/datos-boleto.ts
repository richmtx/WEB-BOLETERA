import { elegirLetra, elegirTintas } from '../../../cartel/boleto';
import { DisenoCartel, disenarCartel, Tinta } from '../../../cartel/diseno-cartel';
import { componerTitular, LineaTitular, separarNombre } from '../../../cartel/titular';
import { Evento } from '../../../modelos/evento';
import { BoletoEmitido } from '../../../modelos/orden';
import { FechaCartel, formatearFecha } from '../../../utilidades/fecha';
import { obtenerCiudad, obtenerRecinto } from '../../../utilidades/lugar';

export interface NombreImpreso {
  principal: LineaTitular[];
  secundario: LineaTitular[];
}

/** Todo lo que se imprime en un boleto, igual en la pantalla que en el PNG. */
export interface DatosBoleto {
  numero: number;
  total: number;
  codigo: string;
  /** "1 de 3" */
  cual: string;
  nombre: string;
  /** El nombre compuesto para cada forma del boleto */
  horizontal: NombreImpreso;
  vertical: NombreImpreso;
  /** null si no se pudieron traer los datos del evento */
  fecha: FechaCartel | null;
  recinto: string;
  ciudad: string;
  diseno: DisenoCartel;
  /** Color del papel: cambia en cada boleto, como en la pila de compra */
  tinta: Tinta;
  letra: Tinta;
}

/** Alto máximo del nombre en cada forma, como porcentaje del ancho disponible */
export const ALTO_HORIZONTAL = 74;
export const ALTO_VERTICAL = 50;
const SEPARACION = 5;

export function reunirDatos(
  boleto: BoletoEmitido,
  total: number,
  evento: Evento | null,
): DatosBoleto {
  const nombre = evento?.nombre ?? 'Tu boleto';
  const diseno = disenarCartel(evento ?? { id: 0, nombre, descripcion: '' });
  const tintas = elegirTintas(diseno);
  const tinta = tintas[(boleto.numero - 1) % tintas.length];
  return {
    numero: boleto.numero,
    total,
    codigo: boleto.codigo,
    cual: `${boleto.numero} de ${total}`,
    nombre,
    horizontal: ajustarNombre(nombre, ALTO_HORIZONTAL),
    vertical: ajustarNombre(nombre, ALTO_VERTICAL),
    fecha: evento && formatearFecha(evento.fecha),
    recinto: obtenerRecinto(evento?.lugar ?? ''),
    ciudad: obtenerCiudad(evento?.lugar ?? ''),
    diseno,
    tinta,
    letra: elegirLetra(tinta),
  };
}

/** El nombre completo siempre cabe: si con más líneas no alcanza, baja el tamaño de todas. */
export function ajustarNombre(nombre: string, maximo: number): NombreImpreso {
  const partes = separarNombre(nombre);
  const conDos = !!partes.secundario;
  const principal = componerTitular(partes.principal, {
    alto: maximo * (conDos ? 0.7 : 0.9),
    maximo: 48,
    minimo: 7,
  });
  const secundario = componerTitular(partes.secundario, { alto: 12, maximo: 20, minimo: 7 });
  const alto = medirLineas(principal) + (conDos ? SEPARACION + medirLineas(secundario) : 0);
  const escala = Math.min(1, maximo / alto);
  const reducir = (linea: LineaTitular) => ({ ...linea, tamano: linea.tamano * escala });
  return { principal: principal.map(reducir), secundario: secundario.map(reducir) };
}

/** Alto de una línea en em: las que llevan acento necesitan más aire. */
export function altoDeLinea(linea: LineaTitular): number {
  return linea.acento ? 1 : 0.85;
}

export function medirLineas(lineas: readonly LineaTitular[]): number {
  return lineas.reduce((alto, linea) => alto + linea.tamano * altoDeLinea(linea), 0);
}

/** Tinta para las luces del escenario: la del cartel que mejor pinta sobre negro. */
export function elegirLuz({ fondo, panel }: DisenoCartel): Tinta {
  return [fondo, panel].find((tinta) => tinta !== 'papel' && tinta !== 'negro') ?? 'bermellon';
}

export function nombrarArchivo({ numero, codigo }: BoletoEmitido): string {
  return `boleto-${numero}-${codigo}.png`;
}
