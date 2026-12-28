import { afterRenderEffect, DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';
import { Movimiento } from '../compartidos/movimiento';

/**
 * Cuando cambia la lista, desliza cada elemento desde su lugar anterior hasta el
 * nuevo. Solo anima transform y se puede interrumpir a medio camino.
 */
@Directive({ selector: '[appReacomodo]' })
export class Reacomodo {
  /** La lista que se pinta; su cambio dispara el reacomodo */
  readonly appReacomodo = input.required<readonly unknown[]>();

  private readonly movimiento = inject(Movimiento);
  private readonly lista = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private lugares = new Map<HTMLElement, { x: number; y: number }>();

  constructor() {
    afterRenderEffect({
      earlyRead: () => {
        this.appReacomodo();
        this.acomodar(!this.movimiento.reducido());
      },
    });

    if (typeof ResizeObserver !== 'undefined') {
      const observador = new ResizeObserver(() => this.acomodar(false));
      observador.observe(this.lista);
      inject(DestroyRef).onDestroy(() => observador.disconnect());
    }
  }

  private acomodar(animar: boolean): void {
    const nuevos = new Map<HTMLElement, { x: number; y: number }>();
    const elementos = [...this.lista.children].filter(
      (hijo): hijo is HTMLElement => hijo instanceof HTMLElement && !hijo.classList.contains('arrancado'),
    );
    // Primero todas las lecturas y después las escrituras.
    const medidas = elementos.map((elemento) => ({
      elemento,
      x: elemento.offsetLeft,
      y: elemento.offsetTop,
      ancho: elemento.offsetWidth,
      alto: elemento.offsetHeight,
      avance: animar ? leerDesplazamiento(elemento) : { x: 0, y: 0 },
    }));
    const estilo = animar ? getComputedStyle(this.lista) : null;
    const duracion = parseFloat(estilo?.getPropertyValue('--tiempo-reacomodo') ?? '') || 420;
    const curva = estilo?.getPropertyValue('--curva-salida').trim() || 'ease-out';

    for (const { elemento, x, y, ancho, alto, avance } of medidas) {
      nuevos.set(elemento, { x, y });
      // Al despegarse, el cartel usa estas medidas para no saltar de lugar.
      elemento.style.setProperty('--x', `${x}px`);
      elemento.style.setProperty('--y', `${y}px`);
      elemento.style.setProperty('--ancho', `${ancho}px`);
      elemento.style.setProperty('--alto', `${alto}px`);

      const antes = this.lugares.get(elemento);
      if (!animar || !antes || (antes.x === x && antes.y === y)) continue;
      elemento.getAnimations?.().forEach((animacion) => animacion.id === 'reacomodo' && animacion.cancel());
      elemento.animate?.(
        [
          { transform: `translate(${antes.x + avance.x - x}px, ${antes.y + avance.y - y}px)` },
          { transform: 'none' },
        ],
        { id: 'reacomodo', duration: duracion, easing: curva },
      );
    }
    this.lugares = nuevos;
  }
}

function leerDesplazamiento(elemento: HTMLElement): { x: number; y: number } {
  const transform = getComputedStyle(elemento).transform;
  if (!transform || transform === 'none') return { x: 0, y: 0 };
  const matriz = new DOMMatrix(transform);
  return { x: matriz.e, y: matriz.f };
}
