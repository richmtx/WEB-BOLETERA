import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Boletera',
    loadComponent: () => import('./cartelera/cartelera').then((m) => m.Cartelera),
  },
  {
    path: 'eventos/:id',
    title: 'Evento | Boletera',
    loadComponent: () =>
      import('./paginas/detalle-evento/detalle-evento').then((m) => m.DetalleEvento),
  },
  {
    path: 'ordenes/:id',
    title: 'Tu orden | Boletera',
    loadComponent: () => import('./paginas/orden/pagina-orden').then((m) => m.PaginaOrden),
  },
  {
    path: 'ordenes/:id/detras-de-camaras',
    title: 'Detrás de cámaras | Boletera',
    loadComponent: () =>
      import('./paginas/detras-de-camaras/detras-de-camaras').then((m) => m.DetrasDeCamaras),
  },
  {
    path: '**',
    title: 'Página no encontrada | Boletera',
    loadComponent: () =>
      import('./paginas/no-encontrada/no-encontrada').then((m) => m.NoEncontrada),
  },
];
