import { crearEvento } from '../pruebas/eventos-de-prueba';
import { filtrarEventos, listarCiudades, soloFuturos } from './filtros';

const eventos = [
  crearEvento({ id: 1, nombre: 'Conferencia Código Abierto', lugar: 'Centro Cantera Rosa, Querétaro, Querétaro' }),
  crearEvento({ id: 2, nombre: 'Festival Raíz y Viento', lugar: 'Parque Los Flamboyanes, Mérida, Yucatán' }),
  crearEvento({ id: 3, nombre: 'Concierto de Rock', lugar: 'Teatro Mérida, Mérida, Yucatán' }),
];
const ids = (texto: string, ciudad = '') => filtrarEventos(eventos, { texto, ciudad }).map((e) => e.id);

describe('filtrarEventos', () => {
  it('busca en el nombre sin distinguir acentos ni mayúsculas', () => {
    expect(ids('codigo')).toEqual([1]);
    expect(ids('RAIZ')).toEqual([2]);
    expect(ids('Cóncierto')).toEqual([3]);
  });

  it('busca en el recinto, pero no en la ciudad', () => {
    expect(ids('flamboyanes')).toEqual([2]);
    expect(ids('merida')).toEqual([3]);
  });

  it('filtra por ciudad y combina ambos filtros', () => {
    expect(ids('', 'merida')).toEqual([2, 3]);
    expect(ids('rock', 'Mérida')).toEqual([3]);
    expect(ids('rock', 'Querétaro')).toEqual([]);
  });

  it('sin filtros conserva todo en su orden', () => {
    expect(ids('   ')).toEqual([1, 2, 3]);
  });
});

it('soloFuturos quita los pasados y conserva el orden', () => {
  const ahora = new Date('2027-01-10T00:00:00Z');
  const lista = [
    crearEvento({ id: 5, fecha: '2027-03-01T00:00:00Z' }),
    crearEvento({ id: 6, fecha: '2027-01-09T00:00:00Z' }),
    crearEvento({ id: 7, fecha: '2027-01-11T00:00:00Z' }),
  ];
  expect(soloFuturos(lista, ahora).map((e) => e.id)).toEqual([5, 7]);
});

it('listarCiudades no repite y ordena', () => {
  expect(listarCiudades([...eventos, crearEvento({ lugar: 'Sin ciudad' })])).toEqual(['Mérida', 'Querétaro']);
});
