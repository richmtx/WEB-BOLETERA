import { calcularDisponibilidad } from './sello';

describe('calcularDisponibilidad', () => {
  it.each([[0, 'agotado'], [1, 'ultimos'], [10, 'ultimos'], [11, 'disponible']])('%i boletos → %s', (boletos, estado) => {
    expect(calcularDisponibilidad(boletos as number)).toBe(estado);
  });
});
