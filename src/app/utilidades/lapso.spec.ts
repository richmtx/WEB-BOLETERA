import { formatearHora, formatearHoraExacta, formatearLapso } from './lapso';

it.each([
  [0, '0 ms'],
  [244, '244 ms'],
  [1_000, '1 s'],
  [35_400, '35.4 s'],
  [59_990, '59.9 s'],
  [60_000, '1 min'],
  [125_000, '2 min 5 s'],
  [3_660_000, '1 h 1 min'],
])('formatearLapso(%i) es "%s"', (ms, texto) => {
  expect(formatearLapso(ms).replace(/\u00a0/g, ' ')).toBe(texto);
});

it('las horas salen en la del centro de México', () => {
  expect(formatearHora('2026-12-29T03:31:50.592Z')).toBe('21:31:50');
  expect(formatearHoraExacta('2026-12-29T03:31:50.092Z')).toBe('21:31:50.092');
});
