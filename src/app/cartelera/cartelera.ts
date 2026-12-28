import { Component, computed, DestroyRef, inject, input, linkedSignal } from '@angular/core';
import { Router } from '@angular/router';
import { Cartel } from '../cartel/cartel';
import { Aviso } from '../compartidos/aviso';
import { ViajeCartel } from '../compartidos/viaje-cartel';
import { ServicioEventos } from '../servicios/servicio-eventos';
import { filtrarEventos, listarCiudades } from '../utilidades/filtros';
import { elegirAnchos } from './acomodo';
import { Buscador } from './buscador';
import { Inclinacion } from './inclinacion';
import { Reacomodo } from './reacomodo';
import { Siluetas } from './siluetas';

const PAUSA_AL_ESCRIBIR = 180;

@Component({
  selector: 'app-cartelera',
  imports: [Aviso, Buscador, Cartel, Inclinacion, Reacomodo, Siluetas],
  styleUrl: './cartelera.scss',
  templateUrl: './cartelera.html',
})
export class Cartelera {
  protected readonly servicio = inject(ServicioEventos);
  private readonly router = inject(Router);
  protected readonly viaje = inject(ViajeCartel);
  /** El cartel que vuelve de su página ya llega volando: no se pega otra vez */
  protected readonly regreso = this.viaje.id();
  private espera: ReturnType<typeof setTimeout> | undefined;

  /** Parámetros de la URL: /?q=luna&ciudad=Puebla */
  readonly q = input<string>();
  readonly ciudad = input<string>();

  /** Copias locales: la pantalla responde al instante y la URL las alcanza después */
  protected readonly texto = linkedSignal(() => this.q() ?? '');
  protected readonly ciudadElegida = linkedSignal(() => this.ciudad() ?? '');

  protected readonly ciudades = computed(() => listarCiudades(this.servicio.eventos()));
  protected readonly visibles = computed(() =>
    filtrarEventos(this.servicio.eventos(), { texto: this.texto(), ciudad: this.ciudadElegida() }),
  );
  /** Qué carteles van anchos según las columnas que haya; CSS elige cuál aplicar */
  protected readonly anchos = computed(() => {
    const cantidad = this.visibles().length;
    return { 2: elegirAnchos(cantidad, 2), 3: elegirAnchos(cantidad, 3), 4: elegirAnchos(cantidad, 4) };
  });

  constructor() {
    this.servicio.cargar();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
  }

  protected buscar(texto: string): void {
    this.texto.set(texto);
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.guardarEnUrl(true), PAUSA_AL_ESCRIBIR);
  }

  protected elegirCiudad(ciudad: string): void {
    this.ciudadElegida.set(ciudad);
    this.guardarEnUrl(false);
  }

  protected limpiar(): void {
    this.texto.set('');
    this.ciudadElegida.set('');
    this.guardarEnUrl(false);
  }

  /** Al escribir se reemplaza la entrada del historial, para no llenarlo de letras. */
  private guardarEnUrl(reemplazar: boolean): void {
    clearTimeout(this.espera);
    this.router.navigate(['/'], {
      queryParams: { q: this.texto().trim() || null, ciudad: this.ciudadElegida() || null },
      replaceUrl: reemplazar,
      scroll: 'manual',
    });
  }
}
