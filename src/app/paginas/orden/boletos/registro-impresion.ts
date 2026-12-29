import { DOCUMENT, inject, Injectable } from '@angular/core';

const CLAVE = 'boletos-impresos';

/** Recuerda qué órdenes ya se imprimieron. Guarda únicamente sus ids, nunca los códigos. */
@Injectable({ providedIn: 'root' })
export class RegistroImpresion {
  private readonly ventana = inject(DOCUMENT).defaultView;
  /** Respaldo para cuando el navegador no deja guardar */
  private readonly enMemoria = new Set<string>();

  yaImpresa(id: string): boolean {
    return this.enMemoria.has(id) || this.leer().includes(id);
  }

  registrar(id: string): void {
    if (this.yaImpresa(id)) return;
    this.enMemoria.add(id);
    try {
      this.ventana?.localStorage.setItem(CLAVE, JSON.stringify([...this.leer(), id]));
    } catch {
      // Sin almacenamiento (modo privado o lleno) basta con la memoria.
    }
  }

  private leer(): string[] {
    try {
      const ids: unknown = JSON.parse(this.ventana?.localStorage.getItem(CLAVE) ?? '[]');
      return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }
}
