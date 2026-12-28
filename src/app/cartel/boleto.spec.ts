import { apilarBoletos, elegirTintas } from './boleto';
import { disenarCartel } from './diseno-cartel';

describe('pila de boletos', () => {
  const evento = { id: 29, nombre: 'Festival Raíz', descripcion: '' };
  const diseno = disenarCartel(evento);

  it('conserva los boletos de abajo al agregar otro', () => {
    expect(apilarBoletos(evento, diseno, 4).slice(0, 3)).toEqual(apilarBoletos(evento, diseno, 3));
  });

  it('usa tintas del cartel que resaltan sobre el bloque', () => {
    for (const nombre of ['Rock', 'Boleros', 'Teatro', 'Comedia', 'Festival', 'Conferencia', 'Otra']) {
      for (let id = 0; id < 20; id++) {
        const cartel = disenarCartel({ id, nombre, descripcion: '' });
        const tintas = elegirTintas(cartel);
        expect(tintas.length).toBeGreaterThan(0);
        expect(tintas).not.toContain(cartel.panel);
      }
    }
  });
});
