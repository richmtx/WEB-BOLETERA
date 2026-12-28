import { inject, Injectable, DOCUMENT } from '@angular/core';

/** Responde qué movimiento acepta la persona y su dispositivo, en el momento de preguntar. */
@Injectable({ providedIn: 'root' })
export class Movimiento {
  private readonly ventana = inject(DOCUMENT).defaultView;

  reducido(): boolean {
    return this.coincide('(prefers-reduced-motion: reduce)');
  }

  permiteInclinacion(): boolean {
    return !this.reducido() && this.coincide('(hover: hover) and (pointer: fine)');
  }

  private coincide(consulta: string): boolean {
    return this.ventana?.matchMedia?.(consulta).matches ?? false;
  }
}
