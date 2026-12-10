import { computed, inject } from '@angular/core';
import { signalStore, withComputed } from '@ngrx/signals';
import { Box, BoxInput, Category, CategoryInput, Sweet, SweetInput } from '../../../core/models/api.models';
import { CatalogApi } from './catalog.api';
import { withCatalogCrud } from './with-catalog-crud';

/*
 * The three catalog stores are provided on the /catalog route (see catalog.routes.ts),
 * so they are shared by every catalog page — the sweet form reuses the loaded
 * categories — and are created fresh after the admin leaves the catalog.
 */

export const CategoriesStore = signalStore(
  withCatalogCrud<Category, CategoryInput>(() => inject(CatalogApi).categories, 'Category'),
  withComputed(({ entities }) => ({
    /** Categories offered in the sweet form's dropdown. */
    options: computed(() =>
      [...entities()].sort((a, b) => a.sortOrder - b.sortOrder || a.nameFr.localeCompare(b.nameFr))
    )
  }))
);

export const SweetsStore = signalStore(
  withCatalogCrud<Sweet, SweetInput>(() => inject(CatalogApi).sweets, 'Sweet')
);

export const BoxesStore = signalStore(
  withCatalogCrud<Box, BoxInput>(() => inject(CatalogApi).boxes, 'Box')
);
