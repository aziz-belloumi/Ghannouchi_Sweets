import { Routes } from '@angular/router';
import { BoxesStore, CategoriesStore, SweetsStore } from './data-access/catalog.stores';

export const CATALOG_ROUTES: Routes = [
  {
    path: '',
    providers: [CategoriesStore, SweetsStore, BoxesStore],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'sweets' },
      {
        path: 'sweets',
        title: 'Sweets · Madame Ghannouchi Admin',
        loadComponent: () => import('./sweets/sweets.page').then((m) => m.SweetsPage)
      },
      {
        path: 'categories',
        title: 'Categories · Madame Ghannouchi Admin',
        loadComponent: () => import('./categories/categories.page').then((m) => m.CategoriesPage)
      },
      {
        path: 'boxes',
        title: 'Boxes · Madame Ghannouchi Admin',
        loadComponent: () => import('./boxes/boxes.page').then((m) => m.BoxesPage)
      }
    ]
  }
];
