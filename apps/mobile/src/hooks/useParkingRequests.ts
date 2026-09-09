import type { ParkingRequest } from '@cargovibe/shared';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '../api/client';
import { parkingRequestsApi } from '../api/parkingRequests';

export type LoadState = 'loading' | 'ready' | 'error';

/**
 * Loads the request list and owns its loading, error and refreshing state.
 *
 * Written by hand rather than pulled from a data-fetching library: two screens
 * and five endpoints do not have the overlapping-cache problem those libraries
 * exist to solve, and this is small enough to read in one sitting. React Query
 * would be the move once server state is shared across many screens.
 */
export function useParkingRequests() {
  const [requests, setRequests] = useState<ParkingRequest[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Guards against writing state after the screen has gone away, which React
  // warns about and which can otherwise resurrect a stale list.
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  const load = useCallback(async (mode: 'initial' | 'refresh') => {
    if (mode === 'refresh') {
      setIsRefreshing(true);
    } else {
      setState('loading');
    }

    try {
      const data = await parkingRequestsApi.list();

      if (!isMounted.current) {
        return;
      }

      setRequests(data);
      setError(null);
      setState('ready');
    } catch (caught) {
      if (!isMounted.current) {
        return;
      }

      setError(caught instanceof ApiError ? caught.message : 'Something went wrong.');

      // A failed refresh keeps the list that is already on screen; a failed
      // first load has nothing to show, so the screen becomes the error.
      if (mode === 'initial') {
        setState('error');
      }
    } finally {
      if (isMounted.current) {
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void load('initial');
  }, [load]);

  return {
    requests,
    state,
    error,
    isRefreshing,
    refresh: useCallback(() => load('refresh'), [load]),
    retry: useCallback(() => load('initial'), [load]),
  };
}
