import { Location } from '@angular/common';
import { ApplicationRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, ViewTransitionInfo } from '@angular/router';
import { Movimiento } from './movimiento';

interface Caja {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/**
 * Lleva el cartel de la cartelera a la página del evento y de regreso con View Transitions.
 * También recuerda de dónde venía la persona, para volver al mismo lugar.
 */
@Injectable({ providedIn: 'root' })
export class ViajeCartel {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly aplicacion = inject(ApplicationRef);
  private readonly movimiento = inject(Movimiento);
  private readonly raiz = inject(DOCUMENT).documentElement;

  private readonly _id = signal<number | null>(null);
  /** Evento cuyo cartel viaja en la navegación actual */
  readonly id = this._id.asReadonly();

  private readonly _urlCartelera = signal('/');
  /** La cartelera con los filtros que tenía */
  readonly urlCartelera = this._urlCartelera.asReadonly();

  private desde = '';
  private hacia = '';

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((evento) => {
      if (!(evento instanceof NavigationStart)) return;
      const actual = this.router.url;
      // En la primera carga no hay página anterior dentro del sitio.
      this.desde = this.router.navigated ? leerRuta(actual) : '';
      this.hacia = leerRuta(evento.url);
      if (this.desde === '/') this._urlCartelera.set(actual);
      this._id.set(leerIdEvento(this.hacia) ?? leerIdEvento(this.desde));
    });
  }

  /** Regresa por el historial si la cartelera está justo atrás: así conserva también el scroll. */
  volverACartelera(): void {
    if (this.desde === '/' && leerRuta(this.router.url) === this.hacia) {
      this.location.back();
    } else {
      this.router.navigateByUrl(this.urlCartelera());
    }
  }

  /** Angular la llama al empezar cada transición, con la página anterior todavía en pantalla. */
  animar({ transition }: ViewTransitionInfo): void {
    // Cambiar un filtro no es cambiar de página: la transición pasa sin verse.
    if (this.desde === this.hacia || this.movimiento.reducido()) {
      this.raiz.classList.add('sin-viaje');
      const limpiar = () => this.raiz.classList.remove('sin-viaje');
      transition.finished.then(limpiar, limpiar);
      return;
    }
    this.aplicacion.tick(); // El cartel elegido ya debe tener su nombre de transición.
    const antes = this.medir();
    transition.ready.then(
      () => this.mover(antes, this.medir()),
      () => undefined, // El navegador la canceló: la página ya cambió de forma normal.
    );
  }

  private medir(): Map<string, Caja> {
    const cajas = new Map<string, Caja>();
    this.raiz.querySelectorAll<HTMLElement>('[data-viaje]').forEach((elemento) => {
      const { left, top, width, height } = elemento.getBoundingClientRect();
      cajas.set(elemento.dataset['viaje']!, {
        x: left + width / 2,
        y: top + height / 2,
        ancho: elemento.offsetWidth,
        alto: elemento.offsetHeight,
      });
    });
    return cajas;
  }

  /** El navegador animaría ancho y alto; aquí se hace lo mismo solo con transform. */
  private mover(antes: Map<string, Caja>, despues: Map<string, Caja>): void {
    const estilo = getComputedStyle(this.raiz);
    const opciones = {
      duration: parseFloat(estilo.getPropertyValue('--tiempo-viaje')) || 480,
      easing: estilo.getPropertyValue('--curva-salida').trim() || 'ease-out',
    };
    for (const [nombre, fin] of despues) {
      const inicio = antes.get(nombre);
      if (!inicio || !fin.ancho || !fin.alto) continue;
      const pseudoElement = `::view-transition-group(${nombre})`;
      const actual = getComputedStyle(this.raiz, pseudoElement).transform;
      const base = actual === 'none' ? '' : actual;
      this.raiz.animate(
        [
          {
            transform: `translate(${inicio.x - fin.x}px, ${inicio.y - fin.y}px) ${base} scale(${inicio.ancho / fin.ancho}, ${inicio.alto / fin.alto})`,
          },
          { transform: `translate(0, 0) ${base} scale(1, 1)` },
        ],
        { ...opciones, pseudoElement },
      );
    }
  }
}

function leerRuta(url: string): string {
  return url.split(/[?#]/)[0] || '/';
}

export function leerIdEvento(ruta: string): number | null {
  const id = /^\/eventos\/(\d+)$/.exec(ruta)?.[1];
  return id ? Number(id) : null;
}
