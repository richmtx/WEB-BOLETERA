import { formatearFecha } from './fecha';
import { obtenerCiudad, obtenerRecinto } from './lugar';
import { formatearPrecio } from './precio';
import { normalizar } from './texto';

describe('lugar', () => {
  it('toma la ciudad del segundo dato', () => {
    expect(obtenerCiudad('Salón Agua Clara, Guadalajara, Jalisco')).toBe('Guadalajara');
    expect(obtenerCiudad('Foro Jacaranda, Ciudad de México')).toBe('Ciudad de México');
    expect(obtenerCiudad('Foro Jacaranda')).toBe('');
  });

  it('toma el recinto del primero', () => {
    expect(obtenerRecinto('Salón Agua Clara, Guadalajara, Jalisco')).toBe('Salón Agua Clara');
  });
});

describe('formatearPrecio', () => {
  it.each([[48000, '$480'], [145000, '$1,450'], [45050, '$450.50'], [0, '$0']])('%i centavos → %s', (centavos, texto) => {
    expect(formatearPrecio(centavos as number)).toBe(texto);
  });
});

describe('formatearFecha', () => {
  it('usa la zona de Ciudad de México y no la de UTC', () => {
    const fecha = formatearFecha('2027-01-18T02:30:00.000Z');
    expect(fecha).toMatchObject({ diaSemana: 'dom', dia: '17', mes: 'ene', anio: '2027', hora: '20:30\u00a0h' });
    expect(fecha.completa).toContain('domingo');
    expect(fecha.completa).toContain('17 de enero de 2027');
  });

  it('escribe la medianoche como 00:00', () => {
    expect(formatearFecha('2027-02-15T06:00:00.000Z')).toMatchObject({ dia: '15', hora: '00:00\u00a0h' });
  });
});

describe('normalizar', () => {
  it('quita acentos, mayúsculas y espacios de más', () => {
    expect(normalizar('  CÓDIGO   Ñandú ')).toBe('codigo nandu');
  });
});
