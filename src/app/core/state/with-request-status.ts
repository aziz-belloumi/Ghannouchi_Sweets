import { computed } from '@angular/core';
import { signalStoreFeature, withComputed, withState } from '@ngrx/signals';

/**
 * Status of the last request a store made. Every store that talks to the API
 * composes this feature, so components read loading and error state the same way.
 */
export type RequestStatus = 'idle' | 'pending' | 'fulfilled' | { error: string };

export interface RequestStatusState {
  requestStatus: RequestStatus;
}

export function withRequestStatus() {
  return signalStoreFeature(
    withState<RequestStatusState>({ requestStatus: 'idle' }),
    withComputed(({ requestStatus }) => ({
      isPending: computed(() => requestStatus() === 'pending'),
      isFulfilled: computed(() => requestStatus() === 'fulfilled'),
      error: computed(() => {
        const status = requestStatus();
        return typeof status === 'object' ? status.error : null;
      })
    }))
  );
}

export const setPending = (): RequestStatusState => ({ requestStatus: 'pending' });
export const setFulfilled = (): RequestStatusState => ({ requestStatus: 'fulfilled' });
export const setError = (error: string): RequestStatusState => ({ requestStatus: { error } });
