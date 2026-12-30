import valores from '../pruebas/valores-cartel.json';
import { elegirTintas } from './boleto';
import { crearRecortes, disenarCartel } from './diseno-cartel';
import { componerTitular, separarNombre } from './titular';

const NOMBRES = {
  rock: 'Rock', boleros: 'Boleros', teatro: 'Teatro', comedia: 'Comedia',
  festival: 'Festival', conferencia: 'Conferencia', general: 'Otra cosa',
};

/** Los motores difieren en el último decimal de Math.sin, que no se ve. */
async function sacarHuella(diseno: unknown): Promise<string> {
  const texto = JSON.stringify(diseno, (_, valor: unknown) =>
    typeof valor === 'number' ? Math.round(valor * 1e6) / 1e6 : valor,
  );
  const suma = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(suma)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Copia de boletera-api/src/correos/cartel/valores-boletera-web.json: es lo que dibuja Chrome y lo
 * que sale en el correo. Si el dibujo cambia a propósito, hay que actualizar los dos proyectos.
 */
describe('el dibujo es el mismo que en el correo', () => {
  it.each(valores)('$tipo $id: $nombre', async ({ descripcion, ...esperado }) => {
    const { id, nombre } = esperado;
    const diseno = disenarCartel({ id, nombre, descripcion });
    const { tipo, giro, fechaALaDerecha, fondo, panel } = diseno;
    const { principal, secundario } = separarNombre(nombre);
    const titular = componerTitular(principal, { alto: secundario ? 54 : 66, maximo: 46, minimo: 9 });
    expect({
      id, nombre, tipo, giro, fechaALaDerecha, fondo, panel,
      tintas: elegirTintas(diseno),
      titular: titular.map(({ texto, tamano }) => [texto, tamano]),
      huella: await sacarHuella(diseno),
    }).toEqual(esperado);
  });

  it('conferencia: no cambia aunque se dibuje cientos de veces', () => {
    const evento = valores.find(({ id }) => id === 30)!;
    const primero = JSON.stringify(disenarCartel(evento));
    for (let i = 0; i < 500; i++) expect(JSON.stringify(disenarCartel(evento))).toBe(primero);
  });
});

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
