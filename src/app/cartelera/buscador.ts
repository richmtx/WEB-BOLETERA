import { Component, computed, input, output } from '@angular/core';
import { normalizar } from '../utilidades/texto';

/** Buscador por nombre o recinto y filtro por ciudad. */
@Component({
  selector: 'app-buscador',
  styleUrl: './buscador.scss',
  template: `
    <form role="search" (submit)="$event.preventDefault()">
      <div class="campo">
        <label for="busqueda">Nombre o recinto</label>
        <input
          #campo
          id="busqueda"
          type="search"
          placeholder="Buscar"
          autocomplete="off"
          enterkeyhint="search"
          [value]="texto()"
          (input)="cambiaTexto.emit(campo.value)"
        />
      </div>
      <div class="campo">
        <label for="ciudad">Ciudad</label>
        <select #lista id="ciudad" (change)="cambiaCiudad.emit(lista.value)">
          <option value="" [selected]="!elegida()">Todas</option>
          @for (opcion of opciones(); track opcion) {
            <option [value]="opcion" [selected]="opcion === elegida()">{{ opcion }}</option>
          }
        </select>
        <svg viewBox="0 0 20 12" aria-hidden="true"><path d="M0 0h20L10 12Z" /></svg>
      </div>
    </form>
  `,
})
export class Buscador {
  readonly texto = input('');
  readonly ciudad = input('');
  readonly ciudades = input<readonly string[]>([]);
  readonly cambiaTexto = output<string>();
  readonly cambiaCiudad = output<string>();

  /** La ciudad de la URL puede venir sin acentos: se empata con la de la lista. */
  protected readonly elegida = computed(() => {
    const ciudad = this.ciudad();
    return this.ciudades().find((c) => normalizar(c) === normalizar(ciudad)) ?? ciudad;
  });

  /** Si la URL trae una ciudad sin eventos, también se muestra para que el filtro sea visible. */
  protected readonly opciones = computed(() => {
    const elegida = this.elegida();
    const ciudades = this.ciudades();
    return !elegida || ciudades.includes(elegida) ? ciudades : [...ciudades, elegida];
  });
}
