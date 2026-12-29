import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ServicioOrdenes } from '../../../servicios/servicio-ordenes';
import { CargaBoletos } from './carga-boletos';

const BOLETOS = [{ numero: 1, codigo: 'BOL-AAAA-BBBB-CCCC' }];
const fallar = (status: number) => throwError(() => new HttpErrorResponse({ status }));

describe('CargaBoletos', () => {
  const obtenerBoletos = vi.fn();
  let carga: CargaBoletos;

  beforeEach(() => {
    vi.useFakeTimers();
    obtenerBoletos.mockReset();
    TestBed.configureTestingModule({
      providers: [CargaBoletos, { provide: ServicioOrdenes, useValue: { obtenerBoletos } }],
    });
    carga = TestBed.inject(CargaBoletos);
  });
  afterEach(() => vi.useRealTimers());

  it.each([[409], [0]])('con %i insiste cada 2 s hasta tenerlos, y ahí para', (status) => {
    obtenerBoletos
      .mockReturnValueOnce(fallar(status as number))
      .mockReturnValueOnce(fallar(status as number))
      .mockReturnValue(of(BOLETOS));
    carga.pedir('x');
    vi.advanceTimersByTime(3999);
    expect(obtenerBoletos).toHaveBeenCalledTimes(2);
    expect(carga.estado()).toBe('cargando');
    vi.advanceTimersByTime(1);
    expect(carga.estado()).toBe('listo');
    expect(carga.boletos()).toEqual(BOLETOS);
    vi.advanceTimersByTime(60_000);
    expect(obtenerBoletos).toHaveBeenCalledTimes(3);
  });

  it('a los 20 s se rinde, y se puede volver a pedir', () => {
    obtenerBoletos.mockReturnValue(fallar(409));
    carga.pedir('x');
    vi.advanceTimersByTime(19_999);
    expect(carga.estado()).toBe('cargando');
    vi.advanceTimersByTime(1);
    expect(carga.estado()).toBe('fallo');
    expect(obtenerBoletos).toHaveBeenCalledTimes(10);
    vi.advanceTimersByTime(60_000);
    expect(obtenerBoletos).toHaveBeenCalledTimes(10);

    obtenerBoletos.mockReturnValue(of(BOLETOS));
    carga.pedir('x');
    vi.advanceTimersByTime(0);
    expect(carga.estado()).toBe('listo');
  });

  it('otro error se avisa sin insistir', () => {
    obtenerBoletos.mockReturnValue(fallar(500));
    carga.pedir('x');
    vi.advanceTimersByTime(20_000);
    expect(carga.estado()).toBe('fallo');
    expect(obtenerBoletos).toHaveBeenCalledOnce();
  });

  it('lista vacía: orden antigua, no es un fallo', () => {
    obtenerBoletos.mockReturnValue(of([]));
    carga.pedir('x');
    vi.advanceTimersByTime(0);
    expect(carga.estado()).toBe('vacia');
  });
});
