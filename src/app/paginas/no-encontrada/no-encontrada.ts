import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-no-encontrada',
  imports: [RouterLink],
  template: `
    <p class="numero" aria-hidden="true">404</p>
    <div class="texto">
      <h1>Aquí no hay ningún cartel</h1>
      <p>La página que buscas no existe o cambió de dirección.</p>
      <a class="boton" routerLink="/">Ir a la cartelera</a>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      align-content: center;
      gap: var(--espacio-8);
      min-height: 100dvh;
      padding: var(--espacio-8) var(--margen-pagina);
      overflow: clip;
      background: var(--tinta-rosa);
    }
    .numero {
      color: var(--tinta-bermellon);
      font: 400 min(60vw, 60vh) / 0.8 var(--letra-cartel);
      transform: rotate(-4deg);
    }
    .texto {
      position: relative;
      display: grid;
      justify-items: start;
      gap: var(--espacio-6);
    }
    h1 {
      max-width: 12ch;
      font: 400 var(--texto-gigante) / 0.98 var(--letra-cartel);
      text-transform: uppercase;
    }
    @media (min-width: 60rem) {
      :host {
        grid-template-columns: 1fr auto;
        align-items: center;
      }
      .numero {
        order: 1;
        font-size: min(42vw, 105vh);
        margin-right: -0.06em;
      }
    }
  `,
})
export class NoEncontrada {}
