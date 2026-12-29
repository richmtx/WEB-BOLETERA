import { Component } from '@angular/core';

/** La taquilla que imprime: toldo, letrero con focos y ranura. La mueve MotorEscenario. */
@Component({
  selector: 'app-taquilla',
  host: { 'aria-hidden': 'true', 'data-maquina': '' },
  template: `
    <div class="toldo"></div>
    <div class="letrero">
      @for (foco of focos; track $index) {
        @if ($index === focos.length / 2) {
          <span>Taquilla</span>
        }
        <i><b data-foco></b></i>
      }
    </div>
    <div class="boca" data-boca></div>
  `,
  styles: `
    :host {
      --franja: calc(100% / 13);

      display: grid;
      grid-template-rows: 34% minmax(0, 1fr) auto;
      padding-bottom: 1rem;
      color: var(--tinta-negro);
      background:
        linear-gradient(var(--tinta-negro) 0 0) bottom / 100% 0.3rem no-repeat,
        var(--tinta-bermellon);
    }
    /* Toldo de rayas con orilla de ondas */
    .toldo {
      margin-inline: -0.6rem;
      background: repeating-linear-gradient(
        90deg,
        var(--tinta-papel) 0 var(--franja),
        var(--tinta-bermellon) var(--franja) calc(var(--franja) * 2)
      );
      mask:
        linear-gradient(#000 0 0) top / 100% 62% no-repeat,
        radial-gradient(ellipse 50% 100% at 50% 0, #000 98%, transparent) bottom left / var(--franja) 40% repeat-x;
    }
    .letrero {
      display: flex;
      align-items: center;
      justify-content: space-evenly;
      padding-inline: 0.5rem;
    }
    span {
      padding-inline: 0.15em;
      font: 400 min(3.5rem, 9.5cqh) / 0.9 var(--letra-cartel);
      text-transform: uppercase;
    }
    i,
    b {
      display: block;
      width: clamp(0.55rem, 2.3cqh, 1rem);
      aspect-ratio: 1;
      border-radius: 50%;
    }
    i {
      background: color-mix(in srgb, var(--tinta-negro) 70%, var(--tinta-bermellon));
    }
    b {
      background: var(--tinta-amarillo);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--tinta-amarillo) 40%, transparent);
    }
    .boca {
      height: 0.8rem;
      margin-inline: 0.7rem;
      background: var(--tinta-negro);
    }
  `,
})
export class Taquilla {
  protected readonly focos = Array.from({ length: 10 });
}
