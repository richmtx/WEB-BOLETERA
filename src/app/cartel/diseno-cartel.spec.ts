import { crearRecortes, disenarCartel } from './diseno-cartel';

const NOMBRES = {
  rock: 'Rock', boleros: 'Boleros', teatro: 'Teatro', comedia: 'Comedia',
  festival: 'Festival', conferencia: 'Conferencia', general: 'Otra cosa',
};

describe('disenarCartel', () => {
  for (const [tipo, nombre] of Object.entries(NOMBRES)) {
    describe(tipo, () => {
      const crear = (id: number) => disenarCartel({ id, nombre, descripcion: '' });

      it('repite el mismo cartel con el mismo id', () => {
        expect(crear(25)).toEqual(crear(25));
      });

      it('cambia con otro id', () => {
        expect(crear(25)).not.toEqual(crear(26));
      });

      it('produce trazos válidos en muchos ids', () => {
        for (let id = 0; id < 60; id++) {
          const cartel = crear(id);
          expect(cartel.tipo).toBe(tipo);
          for (const forma of cartel.capas.flatMap((capa) => capa.formas)) {
            expect(forma.d).toMatch(/^M/);
            expect(forma.d).not.toMatch(/NaN|undefined|Infinity/);
          }
          expect(cartel.corte.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1)).toBe(true);
        }
      });
    });
  }

  it('convierte el recorte en polígonos CSS', () => {
    const { arriba, izquierda } = crearRecortes([[0, 1], [1, 0]]);
    expect(arriba).toBe('polygon(0% calc(var(--hondo) * 1), 100% calc(var(--hondo) * 0), 100% 100%, 0% 100%)');
    expect(izquierda).toBe('polygon(calc(var(--hondo) * 1) 0%, calc(var(--hondo) * 0) 100%, 100% 100%, 100% 0%)');
  });
});
