import { deducirTipo } from './tipo-evento';

describe('deducirTipo', () => {
  it.each([
    ['Los Faroles de Abril: Gira Luz de Barrio', 'La banda de rock presenta su nuevo disco.', 'rock'],
    ['Marina Solveira: Noche de Boleros', 'Voz, piano y guitarra.', 'boleros'],
    ['La casa de los relojes dormidos', 'Obra de teatro de la compañía Telón de Papel.', 'teatro'],
    ['Beto Carranzuela: Se me hizo tarde', 'Noche de comedia en vivo.', 'comedia'],
    ['Festival Raíz y Viento', 'Música, cocina y talleres al aire libre.', 'festival'],
    ['Conferencia Código Abierto en Español', 'Charlas y talleres.', 'conferencia'],
    ['Exposición canina', 'Perros de todas las razas.', 'general'],
  ])('%s → %s', (nombre, descripcion, tipo) => {
    expect(deducirTipo(nombre, descripcion)).toBe(tipo);
  });

  it('ignora mayúsculas y acentos', () => {
    expect(deducirTipo('PROGRAMACIÓN para todos')).toBe('conferencia');
  });

  it('da más peso al nombre que a la descripción', () => {
    expect(deducirTipo('Noche de rock', 'En el teatro, tras la obra.')).toBe('rock');
  });

  it('solo reconoce palabras completas', () => {
    expect(deducirTipo('Rocky y sus amigos', 'Maniobras aéreas')).toBe('general');
  });
});
