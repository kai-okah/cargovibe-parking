import type {
  CreateParkingRequestInput,
  ParkingRequest,
  ParkingStatus,
} from '@cargovibe/shared';

import { apiClient } from './client';

const BASE_PATH = '/parking-requests';

/**
 * One function per endpoint, so screens never build urls or pick HTTP verbs.
 * Types come from @cargovibe/shared, which is the same file the API validates
 * against - a field renamed there stops compiling on both sides at once.
 */
export const parkingRequestsApi = {
  list: () => apiClient.get<ParkingRequest[]>(BASE_PATH),

  get: (id: string) => apiClient.get<ParkingRequest>(`${BASE_PATH}/${id}`),

  create: (input: CreateParkingRequestInput) =>
    apiClient.post<ParkingRequest>(BASE_PATH, input),

  updateStatus: (id: string, status: ParkingStatus, parkingSpotId?: string) =>
    apiClient.patch<ParkingRequest>(`${BASE_PATH}/${id}/status`, {
      status,
      ...(parkingSpotId ? { parkingSpotId } : {}),
    }),

  remove: (id: string) => apiClient.delete<void>(`${BASE_PATH}/${id}`),
};
