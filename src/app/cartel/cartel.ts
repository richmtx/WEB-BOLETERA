import { Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { elegirLetra } from './boleto';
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
  imports: [NgTemplateOutlet, RouterLink, Ilustracion, Sello, TitularCartel],
  host: {
    '[style.--giro]': "diseno().giro + 'deg'",
    '[style.--panel]': "'var(--tinta-' + diseno().panel + ')'",
    '[style.--letra]': "'var(--tinta-' + letra() + ')'",
    '[style.view-transition-name]': "viaja() ? 'cartel' : null",
    '[attr.data-viaje]': "viaja() ? 'cartel' : null",
  },
  styleUrl: './cartel.scss',
  templateUrl: './cartel.html',
})
export class Cartel {
  readonly evento = input.required<Evento>();
  /** En la cartelera es un enlace; en la página del evento es el encabezado */
  readonly enlace = input(true);
  /** Es el cartel que viaja entre la cartelera y su página */
  readonly viaja = input(false);

  protected readonly diseno = computed(() => disenarCartel(this.evento()));
  protected readonly recortes = computed(() => crearRecortes(this.diseno().corte));
  protected readonly letra = computed(() => elegirLetra(this.diseno().panel));
  protected readonly fecha = computed(() => formatearFecha(this.evento().fecha));
  protected readonly ciudad = computed(() => obtenerCiudad(this.evento().lugar));
  /** Largo del texto en em: las ciudades largas se imprimen más chicas para caber */
  protected readonly largoCiudad = computed(() => medirTexto(this.ciudad()));
  protected readonly recinto = computed(() => obtenerRecinto(this.evento().lugar));
  protected readonly precio = computed(() => formatearPrecio(this.evento().precioCentavos));
}
