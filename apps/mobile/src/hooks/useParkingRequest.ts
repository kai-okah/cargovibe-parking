import type { ParkingRequest, ParkingStatus } from '@cargovibe/shared';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '../api/client';
import { parkingRequestsApi } from '../api/parkingRequests';
import type { LoadState } from './useParkingRequests';

export interface StatusChangeResult {
  ok: boolean;
  message: string;
}

/** Loads one request and applies status changes to it. */
export function useParkingRequest(id: string | undefined) {
  const [request, setRequest] = useState<ParkingRequest | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    if (!id) {
      setState('error');
      setError('No request id was provided.');
      return;
    }

    setState('loading');

    try {
      const data = await parkingRequestsApi.get(id);

      if (!isMounted.current) {
        return;
      }

      setRequest(data);
      setError(null);
      setState('ready');
    } catch (caught) {
      if (!isMounted.current) {
        return;
      }

      setError(caught instanceof ApiError ? caught.message : 'Something went wrong.');
      setState('error');
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Applies a transition and reports the outcome for the screen to show.
   *
   * Returns rather than throws, because the caller's job here is to display a
   * message either way, not to handle an exception. On success the updated
   * request the API returns becomes the new state, so the screen shows what was
   * actually stored rather than what we assumed.
   */
  const changeStatus = useCallback(
    async (status: ParkingStatus, parkingSpotId?: string): Promise<StatusChangeResult> => {
      if (!id) {
        return { ok: false, message: 'No request id was provided.' };
      }

      setIsUpdating(true);

      try {
        const updated = await parkingRequestsApi.updateStatus(id, status, parkingSpotId);

        if (isMounted.current) {
          setRequest(updated);
        }

        return { ok: true, message: `Status changed to ${updated.status.replace('_', ' ')}.` };
      } catch (caught) {
        const message =
          caught instanceof ApiError ? caught.message : 'The update could not be applied.';

        // A 409 means someone else moved this request on while it was open, so
        // reload to show what is actually true now.
        if (caught instanceof ApiError && caught.status === 409) {
          void load();
        }

        return { ok: false, message };
      } finally {
        if (isMounted.current) {
          setIsUpdating(false);
        }
      }
    },
    [id, load],
  );

  return { request, state, error, isUpdating, changeStatus, retry: load };
}
