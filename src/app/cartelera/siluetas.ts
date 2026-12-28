import { Component } from '@angular/core';

/** Siluetas de cartel mientras responde la API. */
@Component({
  selector: 'app-siluetas',
  host: { role: 'status' },
  template: `
    <span class="solo-lectores">Cargando la cartelera…</span>
    @for (i of [0, 1, 2, 3, 4, 5]; track i) {
      <div class="silueta" aria-hidden="true" [style.--i]="i">
        <div class="arte"></div>
        <div class="linea"></div>
        <div class="linea media"></div>
        <div class="linea corta"></div>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
      gap: var(--espacio-8);
    }
    .silueta {
      display: grid;
      grid-template-rows: 1fr repeat(3, auto);
      gap: var(--espacio-3);
      aspect-ratio: 100 / 158;
      padding: var(--espacio-3);
      background: var(--tinta-papel);
      animation: latido 1.3s calc(var(--i) * 120ms) ease-in-out infinite alternate;
    }
    .silueta:nth-of-type(odd) {
      rotate: -0.8deg;
    }
    .silueta:nth-of-type(even) {
      rotate: 0.7deg;
    }
    .arte {
      background: color-mix(in srgb, var(--color-pared), var(--tinta-negro) 12%);
      clip-path: polygon(0 0, 100% 0, 100% 88%, 80% 100%, 62% 86%, 40% 99%, 20% 87%, 0 100%);
    }
    .linea {
      height: 3.2rem;
      background: color-mix(in srgb, var(--color-pared), var(--tinta-negro) 24%);
    }
    .media {
      width: 78%;
    }
    .corta {
      width: 46%;
      height: 1.2rem;
    }
    @keyframes latido {
      from {
        opacity: 0.5;
      }
      to {
        opacity: 0.95;
      }
    }
  `,
})
export class Siluetas {}
