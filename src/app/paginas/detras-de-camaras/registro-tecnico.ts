import { Component, computed, input } from '@angular/core';
import { Paso } from '../../modelos/paso';
import { formatearHoraExacta, formatearLapso } from '../../utilidades/lapso';
import { NOMBRES_PASO } from './contenido';
import { medirEspera, medirLapso } from './recorrido';

/** La bitácora tal como la guardó la API: todos los pasos, con sus horas y tiempos exactos. */
@Component({
  selector: 'app-registro-tecnico',
  template: `
    <details>
      <summary>Registro técnico <span>({{ renglones().length }} {{ renglones().length === 1 ? 'paso' : 'pasos' }})</span></summary>
      <p>Es la lista exacta que guardó la API, en hora del centro de México.</p>
      <ol>
        @for (renglon of renglones(); track renglon.id) {
          <li>
            <span class="hora">{{ renglon.hora }}</span>
            <span class="lapso">{{ renglon.lapso }}</span>
            <span class="que">
              {{ renglon.nombre }} <code>{{ renglon.tipo }}</code>
              @if (renglon.detalle) {
                <small>{{ renglon.detalle }}</small>
              }
            </span>
          </li>
        }
      </ol>
    </details>
  `,
  styles: `
    :host {
      display: block;
      padding: var(--espacio-6) var(--margen-pagina) var(--espacio-12);
    }
    summary {
      min-height: 2.75rem;
      font: 400 2rem / 2.75rem var(--letra-cartel);
      text-transform: uppercase;
      cursor: pointer;
    }
    summary span {
      font: 400 1rem / 1 var(--letra-datos);
      text-transform: none;
    }
    ol {
      max-width: 62rem;
      margin: var(--espacio-4) 0 0;
      padding: 0;
      list-style: none;
      font-variant-numeric: tabular-nums;
    }
    li {
      display: grid;
      grid-template-columns: 7.5rem 1fr;
      gap: var(--espacio-1) var(--espacio-4);
      padding-block: var(--espacio-3);
      border-top: 2px solid var(--tinta-negro);
    }
    .hora {
      font-weight: 700;
    }
    .que {
      grid-column: 1 / -1;
      min-width: 0;
    }
    code {
      font: 0.875rem / 1.4 ui-monospace, Consolas, monospace;
      overflow-wrap: anywhere;
    }
    small {
      display: block;
      font-size: 0.9375rem;
      overflow-wrap: anywhere;
    }
    @media (min-width: 44rem) {
      li {
        grid-template-columns: 7.5rem 8rem 1fr;
      }
      .que {
        grid-column: auto;
      }
    }
  `,
})
export class RegistroTecnico {
  readonly pasos = input.required<readonly Paso[]>();

  protected readonly renglones = computed(() =>
    this.pasos().map((paso, i, todos) => ({
      id: paso.id,
      tipo: paso.tipo,
      nombre: NOMBRES_PASO[paso.tipo],
      hora: formatearHoraExacta(paso.creadoEn),
      lapso: i ? `+${formatearLapso(medirLapso(todos[i - 1], paso))}` : 'inicio',
      detalle: detallar(paso),
    })),
  );
}

function detallar(paso: Paso): string {
  if (paso.tipo !== 'correo_fallido') return '';
  const espera = medirEspera(paso);
  return [
    `Intento ${paso.intento} de ${paso.intentosTotales}`,
    paso.codigoError ?? 'sin código',
    paso.simulado ? 'simulada' : 'real',
    espera === null ? 'sin más intentos' : `siguiente en ${formatearLapso(espera)}`,
  ].join(' · ');
}
