import { DestroyRef, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';

/** Las órdenes son privadas: pide a los buscadores que no guarden esta página mientras está abierta. */
export function pedirNoindex(): void {
  const meta = inject(Meta);
  meta.updateTag({ name: 'robots', content: 'noindex' });
  inject(DestroyRef).onDestroy(() => meta.removeTag('name="robots"'));
}
