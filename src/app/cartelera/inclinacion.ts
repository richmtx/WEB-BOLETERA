import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { Movimiento } from '../compartidos/movimiento';

interface Hoja {
  elemento: HTMLElement;
  capas: SVGElement[];
  giro: string;
  /** Posición actual y destino del cursor, de -1 a 1 */
  x: number;
  y: number;
  destinoX: number;
  destinoY: number;
}

const GRADOS = 9;
const DESFASE = [-4, 3, 8];
const SUAVIDAD = 0.14;

/**
 * Inclina en 3D el cartel bajo el cursor y desfasa sus tintas.
 * Se pone en la lista: un solo requestAnimationFrame mueve todos los carteles
 * y se detiene cuando ya no hay nada que mover.
 */
@Directive({
  selector: '[appInclinacion]',
  host: {
    '(pointermove)': 'alMover($event)',
    '(pointerleave)': 'soltar()',
    '(pointercancel)': 'soltar()',
  },
})
export class Inclinacion {
  private readonly movimiento = inject(Movimiento);
  private readonly lista = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly activas = new Map<HTMLElement, Hoja>();
  private cuadro = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.cuadro));
  }

  protected alMover(evento: PointerEvent): void {
    if (evento.pointerType !== 'mouse' || !this.movimiento.permiteInclinacion()) {
      this.soltar();
      return;
    }
    const elemento = (evento.target as Element).closest<HTMLElement>('[data-hoja]');
    this.soltar(elemento);
    if (!elemento || !this.lista.contains(elemento)) return;

    // El contenedor no se inclina, así que su caja es una referencia estable.
    const caja = elemento.parentElement!.getBoundingClientRect();
    const hoja = this.activas.get(elemento) ?? this.registrar(elemento);
    hoja.destinoX = limitar(((evento.clientX - caja.left) / caja.width) * 2 - 1);
    hoja.destinoY = limitar(((evento.clientY - caja.top) / caja.height) * 2 - 1);
    this.arrancar();
  }

  protected soltar(excepto: HTMLElement | null = null): void {
    for (const hoja of this.activas.values()) {
      if (hoja.elemento !== excepto) hoja.destinoX = hoja.destinoY = 0;
    }
    if (this.activas.size) this.arrancar();
  }

  private registrar(elemento: HTMLElement): Hoja {
    const hoja: Hoja = {
      elemento,
      capas: [...elemento.querySelectorAll<SVGElement>('[data-capa]')],
      giro: getComputedStyle(elemento).getPropertyValue('--giro') || '0deg',
      x: 0,
      y: 0,
      destinoX: 0,
      destinoY: 0,
    };
    this.activas.set(elemento, hoja);
    return hoja;
  }

  private arrancar(): void {
    this.cuadro ||= requestAnimationFrame(this.pintar);
  }

  private readonly pintar = (): void => {
    this.cuadro = 0;
    const reducido = this.movimiento.reducido();
    for (const hoja of this.activas.values()) {
      hoja.x += (hoja.destinoX - hoja.x) * SUAVIDAD;
      hoja.y += (hoja.destinoY - hoja.y) * SUAVIDAD;
      const enReposo = !hoja.destinoX && !hoja.destinoY && Math.hypot(hoja.x, hoja.y) < 0.004;
      if (enReposo || reducido || !hoja.elemento.isConnected) {
        hoja.elemento.style.transform = '';
        hoja.capas.forEach((capa) => (capa.style.transform = ''));
        this.activas.delete(hoja.elemento);
        continue;
      }
      const { x, y } = hoja;
      hoja.elemento.style.transform = `perspective(1100px) rotateX(${(-y * GRADOS).toFixed(2)}deg) rotateY(${(x * GRADOS).toFixed(2)}deg) rotate(${hoja.giro})`;
      hoja.capas.forEach((capa, i) => {
        capa.style.transform = `translate(${(x * DESFASE[i]).toFixed(2)}px, ${(y * DESFASE[i]).toFixed(2)}px)`;
      });
    }
    const seMueve = [...this.activas.values()].some(
      (hoja) => Math.hypot(hoja.destinoX - hoja.x, hoja.destinoY - hoja.y) > 0.002,
    );
    if (seMueve) this.arrancar();
  };
}

function limitar(valor: number): number {
  return Math.max(-1, Math.min(1, valor));
}
