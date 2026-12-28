import { DOCUMENT, inject, Injectable } from '@angular/core';

/** Salida a otro sitio, aparte para poder probarla. */
@Injectable({ providedIn: 'root' })
export class Redireccion {
  private readonly documento = inject(DOCUMENT);

  ir(url: string): void {
    this.documento.location.assign(url);
  }
}
