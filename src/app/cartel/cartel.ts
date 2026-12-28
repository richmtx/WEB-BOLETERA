import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Evento } from '../modelos/evento';
import { formatearFecha } from '../utilidades/fecha';
import { obtenerCiudad, obtenerRecinto } from '../utilidades/lugar';
import { formatearPrecio } from '../utilidades/precio';
import { crearRecortes, disenarCartel } from './diseno-cartel';
import { Ilustracion } from './ilustracion';
import { Sello } from './sello';
import { medirTexto } from './titular';
import { TitularCartel } from './titular-cartel';

@Component({
  selector: 'app-cartel',
  imports: [RouterLink, Ilustracion, Sello, TitularCartel],
  host: { '[style.--giro]': "diseno().giro + 'deg'" },
  styleUrl: './cartel.scss',
  templateUrl: './cartel.html',
})
export class Cartel {
  readonly evento = input.required<Evento>();

  protected readonly diseno = computed(() => disenarCartel(this.evento()));
  protected readonly recortes = computed(() => crearRecortes(this.diseno().corte));
  protected readonly letra = computed(() =>
    ['negro', 'azul'].includes(this.diseno().panel) ? 'papel' : 'negro',
  );
  protected readonly fecha = computed(() => formatearFecha(this.evento().fecha));
  protected readonly ciudad = computed(() => obtenerCiudad(this.evento().lugar));
  /** Largo del texto en em: las ciudades largas se imprimen más chicas para caber */
  protected readonly largoCiudad = computed(() => medirTexto(this.ciudad()));
  protected readonly recinto = computed(() => obtenerRecinto(this.evento().lugar));
  protected readonly precio = computed(() => formatearPrecio(this.evento().precioCentavos));
}
