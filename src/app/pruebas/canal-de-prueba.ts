import { Paso } from '../modelos/paso';

/** Hace de EventSource: la prueba decide cuándo abre, qué llega y cómo se corta. */
export class CanalDePrueba {
  static readonly CLOSED = 2;
  static abiertos: CanalDePrueba[] = [];
  static get ultimo(): CanalDePrueba {
    return CanalDePrueba.abiertos.at(-1)!;
  }

  readyState = 0;
  onopen?: () => void;
  onmessage?: (mensaje: { data: string }) => void;
  onerror?: () => void;

  constructor(readonly url: string) {
    CanalDePrueba.abiertos.push(this);
  }

  abrir(historial: readonly Paso[] = []): void {
    this.readyState = 1;
    this.onopen?.();
    this.mandar(...historial);
  }

  mandar(...pasos: readonly Paso[]): void {
    for (const paso of pasos) this.onmessage?.({ data: JSON.stringify(paso) });
  }

  cortar(): void {
    this.readyState = 0;
    this.onerror?.();
  }

  rechazar(): void {
    this.readyState = 2;
    this.onerror?.();
  }

  close(): void {
    this.readyState = 2;
  }
}

/** Simula que la pestaña se oculta o vuelve. */
export function ocultarPestana(oculta: boolean): void {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => oculta });
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (oculta ? 'hidden' : 'visible'),
  });
  document.dispatchEvent(new Event('visibilitychange'));
}
