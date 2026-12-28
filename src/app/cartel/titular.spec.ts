import { componerTitular, medirTexto, separarNombre } from './titular';

const OPCIONES = { alto: 66, maximo: 46, minimo: 9 };

describe('componerTitular', () => {
  it.each([
    'Rock',
    'La casa de los relojes dormidos',
    'Encuentro Internacional de Improvisación Contemporánea y Otras Conversaciones Extraordinariamente Largas',
    'Otorrinolaringológicamenteincomprensible',
    '東京の夜',
  ])('conserva el texto y ninguna línea rebasa el ancho: %s', (nombre) => {
    const lineas = componerTitular(nombre, OPCIONES);
    expect(lineas.map((l) => l.texto).join(' ')).toBe(nombre);
    for (const linea of lineas) {
      expect(medirTexto(linea.texto) * linea.tamano).toBeLessThanOrEqual(100);
      expect(linea.tamano).toBeLessThanOrEqual(46);
    }
  });

  it('prefiere más líneas antes que letra diminuta', () => {
    const lineas = componerTitular('Íntimo y otra gira larguísima por todas las ciudades del país', {
      alto: 13, maximo: 17, minimo: 9,
    });
    expect(lineas.length).toBeGreaterThan(1);
    expect(Math.min(...lineas.map((linea) => linea.tamano))).toBeGreaterThanOrEqual(9);
  });

  it('marca las líneas con acentos', () => {
    expect(componerTitular('Español', OPCIONES)[0].acento).toBe(true);
    expect(componerTitular('Rock', OPCIONES)[0].acento).toBe(false);
  });
});

describe('separarNombre', () => {
  it('separa artista y gira', () => {
    expect(separarNombre('Marina: Noche de Boleros')).toEqual({ principal: 'Marina', secundario: 'Noche de Boleros' });
  });

  it('deja igual los nombres sin dos partes', () => {
    expect(separarNombre('Festival')).toEqual({ principal: 'Festival', secundario: '' });
    expect(separarNombre('Pendiente:')).toEqual({ principal: 'Pendiente:', secundario: '' });
  });
});
