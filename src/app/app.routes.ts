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
    path: '**',
    title: 'Página no encontrada | Boletera',
    loadComponent: () =>
      import('./paginas/no-encontrada/no-encontrada').then((m) => m.NoEncontrada),
  },
];
