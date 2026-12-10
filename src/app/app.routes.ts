import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'auth',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/auth.component').then((m) => m.AuthComponent)
  },
  {
    // Public: anyone can browse the sweets and compose a coffret.
    path: 'builder',
    loadComponent: () =>
      import('./features/box-builder/box-builder.component').then((m) => m.BoxBuilderComponent)
  },
  {
    path: 'checkout',
    canActivate: [authGuard],
    loadComponent: () => import('./features/checkout/checkout.page').then((m) => m.CheckoutPage)
  },
  {
    path: 'orders',
    canActivate: [authGuard],
    loadComponent: () => import('./features/orders/orders.page').then((m) => m.OrdersPage)
  },
  {
    path: 'orders/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/orders/order-detail.page').then((m) => m.OrderDetailPage)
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
