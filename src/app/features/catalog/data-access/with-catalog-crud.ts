import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  withComputed,
  withHooks,
  withMethods,
  withState
} from '@ngrx/signals';
import { addEntity, setAllEntities, updateEntity, withEntities } from '@ngrx/signals/entities';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, firstValueFrom, pipe, switchMap, tap } from 'rxjs';
import { extractApiError } from '../../../core/http/api-error';
import { NotifyService } from '../../../core/notifications/notify.service';
import {
  setError,
  setFulfilled,
  setPending,
  withRequestStatus
} from '../../../core/state/with-request-status';
import { CrudApi } from './catalog.api';

export interface CatalogRecord {
  id: string;
  nameFr: string;
  isActive: boolean;
}

/**
 * Store feature shared by the categories, sweets and boxes stores: an entity
 * collection plus load / save / activate methods with consistent feedback.
 *
 * @param getApi  which collection of {@link CatalogApi} to use (called in an injection context)
 * @param noun    singular name used in notifications, e.g. "Sweet"
 */
export function withCatalogCrud<T extends CatalogRecord, TInput>(
  getApi: () => CrudApi<T, TInput>,
  noun: string
) {
  return signalStoreFeature(
    withEntities<T>(),
    withRequestStatus(),
    withState({ saving: false, search: '', showInactive: true }),
    withComputed(({ entities, search, showInactive }) => ({
      activeCount: computed(() => entities().filter((e) => e.isActive).length),
      /** Entities after the page's search box and "show inactive" switch. */
      visible: computed(() => {
        const term = search().trim().toLowerCase();
        return entities().filter(
          (e) =>
            (showInactive() || e.isActive) &&
            (!term || JSON.stringify(e).toLowerCase().includes(term))
        );
      })
    })),
    withMethods((store, api = getApi(), notify = inject(NotifyService)) => ({
      load: rxMethod<void>(
        pipe(
          tap(() => patchState(store, setPending())),
          switchMap(() =>
            api.list().pipe(
              tap((items) => patchState(store, setAllEntities(items), setFulfilled())),
              catchError((err) => {
                patchState(store, setError(extractApiError(err)));
                return EMPTY;
              })
            )
          )
        )
      ),

      /** Creates (no id) or updates a record. Resolves `true` on success so dialogs can close. */
      async save(input: TInput, id?: string): Promise<boolean> {
        patchState(store, { saving: true });
        try {
          const saved = await firstValueFrom(id ? api.update(id, input) : api.create(input));
          patchState(
            store,
            id ? updateEntity({ id, changes: saved as Partial<T> }) : addEntity(saved),
            { saving: false }
          );
          notify.success(`${noun} “${saved.nameFr}” ${id ? 'updated' : 'created'}.`);
          return true;
        } catch (err) {
          patchState(store, { saving: false });
          notify.error(extractApiError(err));
          return false;
        }
      },

      /** Optimistically flips `isActive`, rolling back if the API refuses. */
      async setActive(record: T, isActive: boolean): Promise<void> {
        patchState(store, updateEntity({ id: record.id, changes: { isActive } as Partial<T> }));
        try {
          const saved = await firstValueFrom(api.setActive(record.id, isActive));
          patchState(store, updateEntity({ id: record.id, changes: saved as Partial<T> }));
          notify.success(`“${record.nameFr}” is now ${isActive ? 'visible on the storefront' : 'hidden'}.`);
        } catch (err) {
          patchState(store, updateEntity({ id: record.id, changes: { isActive: record.isActive } as Partial<T> }));
          notify.error(extractApiError(err));
        }
      },

      setSearch: (search: string) => patchState(store, { search }),
      setShowInactive: (showInactive: boolean) => patchState(store, { showInactive })
    })),
    withHooks({
      onInit(store) {
        store.load();
      }
    })
  );
}
