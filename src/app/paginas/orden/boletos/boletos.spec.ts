import { TestBed } from '@angular/core/testing';
import { encode } from 'uqr';
import { medirTexto } from '../../../cartel/titular';
import { crearEvento } from '../../../pruebas/eventos-de-prueba';
import { acomodar, medirDistancia } from './abanico';
import { calcularQr, MARGEN_QR, trazarQr } from './codigo-qr';
import { BOLETO_HORIZONTAL, BOLETO_VERTICAL, trazarContorno } from './contorno';
import {
  ajustarNombre,
  ALTO_HORIZONTAL,
  ALTO_VERTICAL,
  elegirLuz,
  medirLineas,
  nombrarArchivo,
  reunirDatos,
} from './datos-boleto';
import { partirTexto } from './imagen-boleto';
import { RegistroImpresion } from './registro-impresion';
import { Resorte } from './resorte';

const CODIGO = 'BOL-U5KT-PA49-4P7A';

describe('código QR', () => {
  it('contiene únicamente el código', () => {
    expect(calcularQr(CODIGO)).toEqual(encode(CODIGO, { ecc: 'M', border: 0 }).data);
    expect(calcularQr(CODIGO)).not.toEqual(calcularQr(`${CODIGO} `));
  });

  it('dibuja cada módulo negro una vez, corrido por el margen', () => {
    const modulos = calcularQr(CODIGO);
    const pintados = new Set<string>();
    for (const [, x, y, ancho] of trazarQr(modulos).matchAll(/M(\d+) (\d+)h(\d+)/g)) {
      for (let i = 0; i < +ancho; i++) pintados.add(`${+x + i - MARGEN_QR},${+y - MARGEN_QR}`);
    }
    const negros = modulos.flatMap((fila, y) => fila.flatMap((negro, x) => (negro ? [`${x},${y}`] : [])));
    expect(MARGEN_QR).toBe(4);
    expect([...pintados].sort()).toEqual(negros.sort());
  });
});

describe('datos del boleto', () => {
  it('nombra el archivo con número y código', () => {
    expect(nombrarArchivo({ numero: 2, codigo: CODIGO })).toBe(`boleto-2-${CODIGO}.png`);
  });

  it('reúne lo que se imprime', () => {
    const datos = reunirDatos({ numero: 1, codigo: CODIGO }, 3, crearEvento());
    expect(datos).toMatchObject({ cual: '1 de 3', recinto: 'Foro Jacaranda', ciudad: 'Ciudad de México' });
    expect(datos.fecha!.hora).toContain('20:30');
  });

  it('sin evento conserva el código', () => {
    expect(reunirDatos({ numero: 1, codigo: CODIGO }, 1, null)).toMatchObject({ codigo: CODIGO, fecha: null });
  });

  it.each([
    ['Eco'],
    ['La casa de los relojes dormidos'],
    [`Orquesta: ${'Gran gira de despedida por todo el país '.repeat(3)}`.trim()],
    ['Encuentro internacional de música '.repeat(4).trim() + ' y danza'],
    ['X'.repeat(150)],
  ])('el nombre completo cabe a lo ancho y a lo alto: %s', (nombre) => {
    for (const maximo of [ALTO_HORIZONTAL, ALTO_VERTICAL]) {
      const { principal, secundario } = ajustarNombre(nombre, maximo);
      const lineas = [...principal, ...secundario];
      const escrito = lineas.map((linea) => linea.texto).join(' ');
      expect(escrito.replace(/[: ]/g, '')).toBe(nombre.replace(/[: ]/g, ''));
      expect(medirLineas(lineas)).toBeLessThanOrEqual(maximo + 0.01);
      for (const linea of lineas) expect(medirTexto(linea.texto) * linea.tamano).toBeLessThanOrEqual(100);
    }
  });

  it('cada boleto cambia de tinta y la luz nunca es papel ni negro', () => {
    const datos = [1, 2, 3].map((numero) => reunirDatos({ numero, codigo: CODIGO }, 3, crearEvento()));
    expect(new Set(datos.map((dato) => dato.tinta)).size).toBe(3);
    for (const { tinta, letra } of datos) expect(letra).not.toBe(tinta);
    expect(['papel', 'negro']).not.toContain(elegirLuz(datos[0].diseno));
  });

  it('parte los renglones del PNG sin perder letras', () => {
    const pincel = { measureText: (texto: string) => ({ width: texto.length }) as TextMetrics };
    expect(partirTexto(pincel, 'Foro del Sol', 8)).toEqual(['Foro del', 'Sol']);
    expect(partirTexto(pincel, 'Aabcdefghij', 5)).toEqual(['Aabcd', 'efghi', 'j']);
    expect(partirTexto(pincel, '', 5)).toEqual([]);
  });
});

describe('registro de impresión', () => {
  beforeEach(() => localStorage.clear());

  it('recuerda cada orden al recargar y guarda únicamente su id', () => {
    const registro = recargar();
    expect(registro.yaImpresa('orden-1')).toBe(false);
    registro.registrar('orden-1');
    registro.registrar('orden-1');
    expect(recargar().yaImpresa('orden-1')).toBe(true);
    recargar().registrar('orden-2');
    expect({ ...localStorage }).toEqual({ 'boletos-impresos': '["orden-1","orden-2"]' });
  });

  it('funciona aunque el navegador no deje guardar', () => {
    const guardar = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const registro = recargar();
    registro.registrar('orden-1');
    expect(registro.yaImpresa('orden-1')).toBe(true);
    guardar.mockRestore();
  });

  it('ignora lo que no entiende', () => {
    localStorage.setItem('boletos-impresos', '{roto');
    expect(recargar().yaImpresa('orden-1')).toBe(false);
  });
});

describe('abanico', () => {
  it('mide por el camino más corto y da la vuelta', () => {
    expect([0, 1, 2].map((i) => medirDistancia(i, 0, 3))).toEqual([0, 1, -1]);
    expect(medirDistancia(9, 0, 10)).toBe(-1);
    expect(medirDistancia(1, 9, 10)).toBe(2);
  });

  it('con muchos boletos solo se ven los dos más cercanos de cada lado', () => {
    const visibles = Array.from({ length: 10 }, (_, i) => acomodar(medirDistancia(i, 6, 10), true, false));
    expect(visibles.filter((pose) => pose.opacidad > 0).length).toBe(5);
  });

  it.each([true, false])('al voltear, los demás se apartan y el del frente no se mueve (acostado: %s)', (acostado) => {
    expect(acomodar(0, acostado, true)).toEqual(acomodar(0, acostado, false));
    for (const lado of [1, -1]) {
      const antes = acomodar(lado, acostado, false);
      const aparte = acomodar(lado, acostado, true);
      expect(Math.sign(aparte.x)).toBe(lado);
      expect(Math.abs(aparte.x)).toBeGreaterThan(Math.abs(antes.x) + 0.3);
      expect(aparte.opacidad).toBeLessThan(antes.opacidad);
    }
  });
});

describe('resorte', () => {
  it('llega a su destino, se pasa un poco y descansa', () => {
    const resorte = new Resorte(0, 170, 11);
    resorte.destino = 100;
    let maximo = 0;
    let cuadros = 0;
    while (resorte.avanzar(1 / 60) && cuadros++ < 600) maximo = Math.max(maximo, resorte.valor);
    expect(maximo).toBeGreaterThan(102);
    expect(resorte.valor).toBe(100);
    expect(resorte.quieto).toBe(true);
    expect(cuadros).toBeLessThan(180);
  });

  it('no estalla con cuadros muy lentos', () => {
    const resorte = new Resorte(0, 2600, 30);
    resorte.destino = 10;
    for (let i = 0; i < 100; i++) resorte.avanzar(0.05);
    expect(resorte.valor).toBe(10);
  });
});

describe('contorno', () => {
  it.each([BOLETO_HORIZONTAL, BOLETO_VERTICAL])('cierra en el punto donde empezó: $ancho x $alto', (medidas) => {
    let [x, y] = [0, 0];
    let inicio = '';
    for (const [, orden, numeros] of trazarContorno(medidas).matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
      const n = numeros.trim().split(/ /).map(Number);
      if (orden === 'M') [x, y] = n;
      if (orden === 'H') x = n[0];
      if (orden === 'V') y = n[0];
      if (orden === 'h') x += n[0];
      if (orden === 'v') y += n[0];
      if (orden === 'a') [x, y] = [x + n[5], y + n[6]];
      if (orden === 'M') inicio = `${x},${y}`;
      expect(x).toBeGreaterThanOrEqual(medidas.orilla - 0.01);
      expect(x).toBeLessThanOrEqual(medidas.ancho - medidas.orilla + 0.01);
      expect(y).toBeLessThanOrEqual(medidas.alto - medidas.orilla + 0.01);
    }
    // El último lado lo cierra la Z: basta con volver a la orilla izquierda.
    expect(x).toBeCloseTo(Number(inicio.split(',')[0]));
  });
});

/** Cada uno empieza con la memoria vacía, como al recargar la página. */
function recargar(): RegistroImpresion {
  TestBed.resetTestingModule();
  return TestBed.inject(RegistroImpresion);
}
