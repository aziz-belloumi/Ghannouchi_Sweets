import { Routes } from '@angular/router';
import { adminGuard, guestGuard } from './core/auth/auth.guards';
import { OrdersStore } from './features/orders/data-access/orders.store';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Sign in · Madame Ghannouchi Admin',
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage)
  },
  {
    path: '',
    canActivate: [adminGuard],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard · Madame Ghannouchi Admin',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage)
      },
      {
        path: 'orders',
        title: 'Orders · Madame Ghannouchi Admin',
        // Route-scoped store: filters and paging survive leaving and coming back.
        providers: [OrdersStore],
        loadComponent: () => import('./features/orders/orders.page').then((m) => m.OrdersPage)
      },
      {
        path: 'reports',
        title: 'Sales report · Madame Ghannouchi Admin',
        loadComponent: () => import('./features/reports/reports.page').then((m) => m.ReportsPage)
      },
      {
        path: 'catalog',
        loadChildren: () => import('./features/catalog/catalog.routes').then((m) => m.CATALOG_ROUTES)
      },
      {
        path: 'customers',
        title: 'Customers · Madame Ghannouchi Admin',
        loadComponent: () =>
          import('./features/customers/customers.page').then((m) => m.CustomersPage)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
