import { HttpErrorResponse } from '@angular/common/http';
import { ajustarCantidad, calcularLimite, calcularTotal, contarBoletos } from './cantidad';
import { calcularRestante, calcularUrgencia, formatearRestante } from './contador';
import { clasificarError, leerMensajes } from './errores-api';
import { esUrlDeStripe } from './url-pago';

describe('cantidad', () => {
  it.each([[5000, 10], [10, 10], [4, 4], [0, 0], [-1, 0]])('con %i disponibles el límite es %i', (disponibles, limite) => {
    expect(calcularLimite(disponibles)).toBe(limite);
  });

  it.each([[0, 50, 1], [11, 50, 10], [5, 3, 3], [2, 3, 2], [4, 0, 1]])('%i elegidos con %i disponibles → %i', (cantidad, disponibles, esperado) => {
    expect(ajustarCantidad(cantidad, disponibles)).toBe(esperado);
  });

  it('calcula el total en centavos exactos', () => {
    expect(calcularTotal(145000, 3)).toBe(435000);
    expect(calcularTotal(1010, 3)).toBe(3030);
  });

  it('usa singular y plural', () => {
    expect(contarBoletos(1)).toBe('1 boleto');
    expect(contarBoletos(2)).toBe('2 boletos');
  });
});

describe('contador', () => {
  const limite = '2027-01-01T00:15:00.000Z';
  const a = (texto: string) => calcularRestante(limite, Date.parse(texto));

  it('sale de la hora límite, sin importar cuántas veces se consulte', () => {
    expect(a('2027-01-01T00:00:00Z')).toBe(900_000);
    expect(a('2027-01-01T00:14:30Z')).toBe(30_000);
    expect(a('2027-01-01T03:00:00Z')).toBe(0);
  });

  it.each([[900_000, '15:00'], [299_001, '05:00'], [272_000, '04:32'], [900, '00:01'], [0, '00:00'], [86_400_000, '1440:00']])('%i ms → %s', (ms, texto) => {
    expect(formatearRestante(ms)).toBe(texto);
  });

  it.each([[300_001, 'normal'], [300_000, 'amarillo'], [60_001, 'amarillo'], [60_000, 'rojo'], [1, 'rojo'], [0, 'cero']])('%i ms → %s', (ms, urgencia) => {
    expect(calcularUrgencia(ms)).toBe(urgencia);
  });
});

describe('errores de la API', () => {
  const crear = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

  it('lee "message" como texto o como lista', () => {
    expect(leerMensajes(crear(409, { message: 'No alcanzan' }))).toEqual(['No alcanzan']);
    expect(leerMensajes(crear(400, { message: ['Uno', 'Dos'] }))).toEqual(['Uno', 'Dos']);
  });

  it('tolera cuerpos inesperados', () => {
    for (const cuerpo of [null, 'texto', {}, { message: 5 }, { message: ['', null] }]) {
      expect(leerMensajes(crear(500, cuerpo))).toEqual([]);
    }
    expect(leerMensajes(new Error('timeout'))).toEqual([]);
  });

  it.each([[400, 'invalido'], [404, 'no-existe'], [409, 'conflicto'], [502, 'otro'], [0, 'sin-respuesta']])('%i → %s', (status, clase) => {
    expect(clasificarError(crear(status as number))).toBe(clase);
  });
});

describe('esUrlDeStripe', () => {
  it('acepta la página de cobro', () => {
    expect(esUrlDeStripe('https://checkout.stripe.com/c/pay/cs_test_123#abc')).toBe(true);
  });

  it.each([
    'http://checkout.stripe.com/c/pay',
    'https://checkout.stripe.com.malo.com/',
    'https://malo.com/checkout.stripe.com',
    'https://checkout.stripe.com@malo.com/',
    'https://yo:clave@checkout.stripe.com/',
    'https://checkout.stripe.com:8443/',
    'https://stripe.com/',
    'javascript:alert(1)',
    '//checkout.stripe.com/',
    '',
    null,
    undefined,
    7,
  ])('rechaza %s', (url) => {
    expect(esUrlDeStripe(url)).toBe(false);
  });
});
