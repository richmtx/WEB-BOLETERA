import { deducirVista } from './estado-orden';

describe('deducirVista', () => {
  const ahora = Date.parse('2027-01-01T00:00:00Z');
  const vigente = '2027-01-01T00:10:00Z';
  const vencida = '2026-12-31T23:59:59Z';
  const ver = (
    estado: 'pendiente' | 'pagada' | 'cancelada',
    { expiraEn = vigente as string | null, pago = undefined as string | undefined, esperaAgotada = false } = {},
  ) => deducirVista({ estado, expiraEn }, { pago, ahora, esperaAgotada });

  it('pendiente: se puede pagar, con o sin hora límite', () => {
    expect(ver('pendiente')).toBe('pendiente');
    expect(ver('pendiente', { expiraEn: null })).toBe('pendiente');
    expect(ver('pendiente', { pago: 'cancelado' })).toBe('pendiente');
    expect(ver('pendiente', { pago: 'cualquier-cosa' })).toBe('pendiente');
  });

  it('?pago=exitoso nunca basta para darla por pagada', () => {
    expect(ver('pendiente', { pago: 'exitoso' })).toBe('confirmando');
    expect(ver('pendiente', { pago: 'exitoso', esperaAgotada: true })).toBe('sin-confirmar');
    expect(ver('pendiente', { pago: 'exitoso', expiraEn: vencida })).toBe('confirmando');
    expect(ver('cancelada', { pago: 'exitoso' })).toBe('cancelada');
  });

  it('al llegar a cero deja de ser pagable', () => {
    expect(ver('pendiente', { expiraEn: vencida })).toBe('venciendo');
    expect(ver('pendiente', { expiraEn: '2027-01-01T00:00:00Z' })).toBe('venciendo');
    expect(ver('pendiente', { expiraEn: vencida, esperaAgotada: true })).toBe('sin-cierre');
  });

  it('pagada y cancelada mandan sobre la URL y el reloj', () => {
    expect(ver('pagada', { pago: 'cancelado', expiraEn: vencida })).toBe('pagada');
    expect(ver('cancelada', { expiraEn: null })).toBe('cancelada');
  });
});
