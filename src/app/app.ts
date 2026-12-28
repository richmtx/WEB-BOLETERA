import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, pairwise } from 'rxjs';
import { ViajeCartel } from './compartidos/viaje-cartel';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  constructor() {
    inject(ViajeCartel); // Debe escuchar al router desde la primera navegación.
    // Al cambiar de página (no de filtros), el foco pasa al contenido nuevo.
    inject(Router)
      .events.pipe(
        filter((evento) => evento instanceof NavigationEnd),
        map((evento) => evento.urlAfterRedirects.split(/[?#]/)[0]),
        pairwise(),
        filter(([anterior, actual]) => anterior !== actual),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.enfocar());
  }

  protected irAlContenido(evento: Event): void {
    evento.preventDefault();
    this.enfocar();
  }

  private enfocar(): void {
    this.contenido().nativeElement.focus({ preventScroll: true });
  }
}
