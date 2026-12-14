import { Routes } from '@angular/router';
import { adminGuard } from './core/admin.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'harta' },
  {
    path: 'harta',
    title: 'ReturMap — harta punctelor SGR',
    loadComponent: () =>
      import('./features/map-view/map-view').then((m) => m.MapViewComponent),
  },
  {
    path: 'acoperire',
    title: 'ReturMap — acoperire',
    loadComponent: () =>
      import('./features/coverage-dashboard/coverage-dashboard').then(
        (m) => m.CoverageDashboardComponent,
      ),
  },
  {
    path: 'administrare',
    title: 'ReturMap — administrare',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin-panel/admin-panel').then(
        (m) => m.AdminPanelComponent,
      ),
  },
  {
    path: 'cont',
    title: 'ReturMap — cont',
    loadComponent: () =>
      import('./features/auth-pages/login').then((m) => m.LoginComponent),
  },
  { path: '**', redirectTo: 'harta' },
];
