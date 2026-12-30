import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Movimiento } from '../../../compartidos/movimiento';
import { crearEvento } from '../../../pruebas/eventos-de-prueba';
import { EscenarioBoletos } from './escenario-boletos';
import { ImagenBoleto } from './imagen-boleto';
import { GUION, JALON } from './motor-escenario';

const CLAVE = 'boletos-impresos';

describe('EscenarioBoletos', () => {
  const guardar = vi.fn<() => Promise<void>>();
  let pendientes: Map<number, FrameRequestCallback>;
  let ahora: number;
  let fixture: ComponentFixture<EscenarioBoletos>;
  let raiz: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    guardar.mockReset().mockResolvedValue(undefined);
    pendientes = new Map();
    ahora = 1000;
    let id = 0;
    vi.stubGlobal('requestAnimationFrame', (hacer: FrameRequestCallback) => {
      pendientes.set(++id, hacer);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (cual: number) => pendientes.delete(cual));
  });

  afterEach(() => vi.unstubAllGlobals());

  /** Corre el reloj de la escena cuadro por cuadro. */
  async function pasar(segundos: number): Promise<void> {
    for (let i = 0; i < Math.round(segundos * 60); i++) {
      ahora += 1000 / 60;
      const listos = [...pendientes.values()];
      pendientes.clear();
      listos.forEach((hacer) => hacer(ahora));
    }
    await fixture.whenStable();
  }

  async function abrir({ cantidad = 3, reciente = false, reducido = false } = {}): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        { provide: ImagenBoleto, useValue: { guardar } },
        { provide: Movimiento, useValue: { reducido: () => reducido, permiteInclinacion: () => !reducido } },
      ],
    });
    fixture = TestBed.createComponent(EscenarioBoletos);
    const boletos = Array.from({ length: cantidad }, (_, i) => ({ numero: i + 1, codigo: `BOL-AAAA-BBBB-000${i}` }));
    fixture.componentRef.setInput('boletos', boletos);
    fixture.componentRef.setInput('evento', crearEvento());
    fixture.componentRef.setInput('ordenId', 'orden-1');
    fixture.componentRef.setInput('reciente', reciente);
    raiz = fixture.nativeElement;
    await fixture.whenStable();
  }

  async function colgar(): Promise<void> {
    await abrir({ reciente: true });
    await vi.waitFor(async () => {
      await fixture.whenStable();
      expect(fase()).toBe('imprimiendo');
    });
    await pasar(GUION.colgar + 0.1);
    expect(fase()).toBe('colgando');
  }

  const fase = () => raiz.dataset['fase'];
  const uno = <T extends HTMLElement = HTMLElement>(selector: string) => raiz.querySelector<T>(selector)!;
  const cartas = () => [...raiz.querySelectorAll<HTMLElement>('app-boleto-orden')];
  const cual = () => uno('.cual').textContent!.trim();
  const anuncio = () => uno('[role="status"]').textContent;
  const inertes = (carta: HTMLElement) =>
    ['.eje', '.frente', '.reverso'].map((parte) => carta.querySelector(parte)!.hasAttribute('inert'));

  async function pulsar(selector: string): Promise<void> {
    uno(selector).click();
    await fixture.whenStable();
  }

  function puntero(tipo: string, x: number, y: number, clase = 'touch', carta = cartas()[0]): void {
    carta.dispatchEvent(
      new PointerEvent(tipo, { pointerId: 1, isPrimary: true, clientX: x, clientY: y, pointerType: clase, bubbles: true }),
    );
  }

  it('sin estreno muestra directo el resultado final', async () => {
    await abrir();
    expect(fase()).toBe('abierto');
    expect(cual()).toBe('Boleto 1 de 3');
    expect(localStorage.getItem(CLAVE)).toBeNull();
    expect(pendientes.size).toBe(0);
  });

  it('imprime en 3 a 4 segundos, cuelga y espera sin arrancarse ni registrarse', async () => {
    expect(GUION.colgar).toBeGreaterThanOrEqual(3);
    expect(GUION.colgar).toBeLessThanOrEqual(4);
    await colgar();
    expect(uno('.pista').textContent).toContain('Jálalo para arrancarlo');
    await pasar(20);
    expect(fase()).toBe('colgando');
    expect(localStorage.getItem(CLAVE)).toBeNull();
    // Ya no se mece: el reloj se detuvo.
    expect(pendientes.size).toBe(0);
  });

  it('si se suelta antes, regresa a la ranura; al pasar el punto se desprende y se registra', async () => {
    await colgar();
    const reposo = cartas()[0].style.transform;
    puntero('pointerdown', 100, 100, 'mouse');
    puntero('pointermove', 100, 100 + JALON * 0.7, 'mouse');
    await pasar(0.3);
    expect(cartas()[0].style.transform).not.toBe(reposo);
    puntero('pointerup', 100, 100 + JALON * 0.7, 'mouse');
    await pasar(8);
    expect(fase()).toBe('colgando');
    expect(cartas()[0].style.transform).toBe(reposo);

    puntero('pointerdown', 100, 100, 'mouse');
    puntero('pointermove', 100, 100 + JALON + 5, 'mouse');
    await fixture.whenStable();
    expect(fase()).toBe('abierto');
    expect(localStorage.getItem(CLAVE)).toBe('["orden-1"]');
    // El clic que sigue al soltar no lo voltea.
    cartas()[0].click();
    await pasar(6);
    expect(inertes(cartas()[0])).toEqual([false, false, true]);
    expect(uno('app-taquilla').style.visibility).toBe('hidden');
    expect(pendientes.size).toBe(0);
  });

  it('el botón arranca el boleto y conserva el foco', async () => {
    await colgar();
    document.body.append(raiz);
    uno('.principal').focus();
    await pulsar('.principal');
    await pasar(0.5);
    expect(fase()).toBe('abierto');
    expect(document.activeElement).toBe(uno('.voltear'));
    expect(anuncio()).toContain('listos');
    raiz.remove();
  });

  it('saltar registra la orden y lleva al final', async () => {
    await abrir({ reciente: true });
    await pulsar('.saltar');
    expect(fase()).toBe('abierto');
    expect(localStorage.getItem(CLAVE)).toBe('["orden-1"]');
    await pasar(5);
    expect(fase()).toBe('abierto');
  });

  it('volver a imprimir repite la escena', async () => {
    await abrir();
    await pulsar('.siguiente');
    await pulsar('.repetir');
    expect(fase()).not.toBe('abierto');
    await vi.waitFor(async () => {
      await fixture.whenStable();
      expect(fase()).toBe('imprimiendo');
    });
    await pasar(GUION.colgar + 0.1);
    expect(fase()).toBe('colgando');
  });

  it('una orden ya impresa no se vuelve a imprimir', async () => {
    localStorage.setItem(CLAVE, '["orden-1"]');
    await abrir({ reciente: true });
    expect(fase()).toBe('abierto');
  });

  it('con menos movimiento va directo al final, sin animar', async () => {
    await abrir({ reciente: true, reducido: true });
    expect(fase()).toBe('abierto');
    expect(localStorage.getItem(CLAVE)).toBe('["orden-1"]');
    expect(raiz.querySelector('.repetir')).toBeNull();
    await pulsar('.voltear');
    expect(uno('[data-eje]').style.transform).toContain('rotateY(180deg)');
    await pulsar('.siguiente');
    expect(cual()).toBe('Boleto 2 de 3');
    expect(pendientes.size).toBe(0);
  });

  it('solo una cara es accesible y el giro se anuncia', async () => {
    await abrir();
    expect(cartas().map(inertes)).toEqual([
      [false, false, true],
      [true, false, true],
      [true, false, true],
    ]);
    await pulsar('.voltear');
    expect(inertes(cartas()[0])).toEqual([false, true, false]);
    expect(anuncio()).toContain('Reverso');
    await pasar(3);
    expect(uno('[data-eje]').style.transform).toContain('rotateY(180deg)');
    expect(pendientes.size).toBe(0);
  });

  it('cambia con botones, con flechas y eligiendo un boleto, siempre de frente', async () => {
    await abrir();
    await pulsar('.voltear');
    await pulsar('.siguiente');
    expect(cual()).toBe('Boleto 2 de 3');
    expect(inertes(cartas()[1])).toEqual([false, false, true]);
    raiz.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    raiz.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(cual()).toBe('Boleto 3 de 3');
    raiz.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true }));
    await fixture.whenStable();
    expect(cual()).toBe('Boleto 3 de 3');
    await pulsar('[aria-label="Ver boleto 2 de 3"]');
    await pasar(4);
    expect(cual()).toBe('Boleto 2 de 3');
    expect(cartas()[1].style.zIndex).toBe('20');
  });

  it('deslizar cambia de boleto, pero un arrastre vertical no', async () => {
    await abrir();
    puntero('pointerdown', 200, 100);
    puntero('pointermove', 195, 160);
    puntero('pointermove', 60, 170);
    puntero('pointerup', 60, 170);
    await fixture.whenStable();
    expect(cual()).toBe('Boleto 1 de 3');
    puntero('pointerdown', 200, 100);
    puntero('pointermove', 120, 104);
    puntero('pointerup', 120, 104);
    await fixture.whenStable();
    expect(cual()).toBe('Boleto 2 de 3');
  });

  it('con diez solo se pueden elegir los cercanos', async () => {
    await abrir({ cantidad: 10 });
    expect(cual()).toBe('Boleto 1 de 10');
    expect(raiz.querySelectorAll('.elegir').length).toBe(4);
    expect(cartas().filter((carta) => carta.style.visibility !== 'hidden').length).toBe(5);
  });

  it('con uno no hay flechas ni cambio', async () => {
    await abrir({ cantidad: 1 });
    expect(cual()).toBe('Tu boleto');
    expect(raiz.querySelector('.flecha')).toBeNull();
    raiz.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await fixture.whenStable();
    expect(cual()).toBe('Tu boleto');
  });

  it('guarda el boleto que está al frente y avisa si falla', async () => {
    await abrir();
    await pulsar('.siguiente');
    await pulsar('.principal');
    expect(guardar).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ numero: 2 }),
      'boleto-2-BOL-AAAA-BBBB-0001.png',
    );
    guardar.mockRejectedValueOnce(new Error('sin lienzo'));
    await pulsar('.principal');
    await fixture.whenStable();
    expect(uno('[role="alert"]').textContent).toContain('No pudimos crear la imagen');
  });
});

/** jsdom no acomoda la página, así que se hace la cuenta con los estilos que de verdad se aplican. */
it.each([320, 340, 359])('a %i px "Guardar boleto" cabe entre las flechas, y todas se pueden tocar', (pantalla) => {
  const fixture = TestBed.createComponent(EscenarioBoletos);
  fixture.componentRef.setInput('boletos', [{ numero: 1, codigo: 'BOL-AAAA-BBBB-CCCC' }]);
  fixture.componentRef.setInput('evento', crearEvento());
  fixture.componentRef.setInput('ordenId', 'x');
  fixture.detectChanges();
  const angosta = [...document.styleSheets]
    .flatMap((hoja) => [...hoja.cssRules])
    .filter((regla) => regla instanceof CSSMediaRule)
    .find(({ media }) => media.mediaText.includes('max-width: 22.49rem'))!;
  const reglas = [...angosta.cssRules] as CSSStyleRule[];
  const leer = (selector: string, propiedad: string) =>
    reglas.find((regla) => regla.selectorText.startsWith(selector))!.style.getPropertyValue(propiedad);

  const columnas = leer('footer', 'grid-template-columns').split(' ');
  const flecha = parseFloat(columnas[0]) * 16;
  expect(columnas.at(-1)).toBe(columnas[0]);
  expect(flecha).toBeGreaterThanOrEqual(44);
  expect(parseFloat(leer('.principal', 'padding-inline'))).toBe(0);
  const TEXTO = 153; // "Guardar boleto" medido en Chrome
  const ORILLA = 16;
  const HUECO = 8;
  expect(pantalla - 2 * (ORILLA + flecha + HUECO) - TEXTO).toBeGreaterThanOrEqual(2 * 12);
});
