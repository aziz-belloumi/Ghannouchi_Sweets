import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'auth',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/auth.component').then((m) => m.AuthComponent)
  },
  {
    path: 'builder',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/box-builder/box-builder.component').then(
        (m) => m.BoxBuilderComponent
      )
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'builder'
  },
  {
    path: '**',
    redirectTo: 'builder'
  }
];
