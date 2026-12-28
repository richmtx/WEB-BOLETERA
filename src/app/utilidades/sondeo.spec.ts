import { of, throwError } from 'rxjs';
import { sondearHasta, sondearVisible } from './sondeo';

describe('sondeo', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function crearDocumento() {
    const documento = new EventTarget() as unknown as { hidden: boolean } & Document;
    const cambiar = (oculto: boolean) => {
      documento.hidden = oculto;
      documento.dispatchEvent(new Event('visibilitychange'));
    };
    documento.hidden = false;
    return { documento, cambiar };
  }

  it('consulta al empezar y cada 10 s, se pausa oculta y termina al salir', () => {
    const { documento, cambiar } = crearDocumento();
    const consultar = vi.fn(() => of(1));
    const consulta = sondearVisible(documento, 10_000, consultar).subscribe();
    vi.advanceTimersByTime(20_000);
    expect(consultar).toHaveBeenCalledTimes(3);
    cambiar(true);
    vi.advanceTimersByTime(60_000);
    expect(consultar).toHaveBeenCalledTimes(3);
    cambiar(false);
    vi.advanceTimersByTime(0);
    expect(consultar).toHaveBeenCalledTimes(4);
    consulta.unsubscribe();
    vi.advanceTimersByTime(60_000);
    expect(consultar).toHaveBeenCalledTimes(4);
  });

  it('termina al agotarse el plazo aunque haya fallos', () => {
    const consultar = vi.fn(() => throwError(() => new Error('red')));
    const terminar = vi.fn();
    sondearHasta(2000, 30_000, consultar).subscribe({ complete: terminar });
    vi.advanceTimersByTime(29_999);
    expect(terminar).not.toHaveBeenCalled();
    expect(consultar).toHaveBeenCalledTimes(15);
    vi.advanceTimersByTime(60_000);
    expect(terminar).toHaveBeenCalledOnce();
    expect(consultar.mock.calls.length).toBeLessThanOrEqual(16);
  });
});
