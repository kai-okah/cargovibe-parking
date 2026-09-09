/** Rules for parking requests.*/

import { randomUUID } from 'node:crypto';
import {
  INITIAL_STATUS,
  PARKING_STATUSES,
  canTransition,
  isFinalStatus,
  isParkingStatus,
  validateCreateRequest,
  type CreateParkingRequestInput,
  type ParkingRequest,
} from '@cargovibe/shared';

import { conflict, notFound, validationFailed } from '../errors/appError.js';
import type { ParkingRequestRepository } from '../repository/parkingRequestRepository.js';

export class ParkingRequestService {
  /**
   * The repository is injected rather than imported, so tests can supply an
   * empty store and a database implementation can replace it untouched.
   */
  constructor(private readonly repository: ParkingRequestRepository) {}

  async listRequests(): Promise<ParkingRequest[]> {
    return this.repository.findAll();
  }

  /** Turns "no such record" into a reportable failure. */
  async getRequest(id: string): Promise<ParkingRequest> {
    const request = await this.repository.findById(id);

    if (!request) {
      throw notFound(id);
    }

    return request;
  }

  /** Validates the submitted fields, then assigns the id and starting status.*/
  async createRequest(input: unknown): Promise<ParkingRequest> {
    const errors = validateCreateRequest(input);

    if (errors.length > 0) {
      throw validationFailed(errors);
    }

    // Safe to narrow: validateCreateRequest just proved the shape.
    const payload = input as CreateParkingRequestInput;

    const request: ParkingRequest = {
      id: `parking_${randomUUID()}`,
      driverName: payload.driverName,
      licensePlate: payload.licensePlate,
      truckType: payload.truckType,
      requestedFrom: payload.requestedFrom,
      requestedUntil: payload.requestedUntil,
      status: INITIAL_STATUS,
      // Spread conditionally so an absent note stays absent rather than
      // becoming a key holding undefined.
      ...(payload.note !== undefined ? { note: payload.note } : {}),
    };

    return this.repository.create(request);
  }

  /**
   * Applies a status change if the status machine allows it from where the
   * request currently stands.
   */
  async updateStatus(id: string, input: unknown): Promise<ParkingRequest> {
    const current = await this.getRequest(id);

    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw validationFailed([
        { field: 'body', message: 'Request body must be a JSON object.' },
      ]);
    }

    const body = input as Record<string, unknown>;
    const next = body.status;
    const spot = body.parkingSpotId;

    // Bad input: not a status this system recognises.
    if (!isParkingStatus(next)) {
      throw validationFailed([
        {
          field: 'status',
          message: `status must be one of: ${PARKING_STATUSES.join(', ')}.`,
        },
      ]);
    }

    // Conflict: the request is finished. Checked before legality
    if (isFinalStatus(current.status)) {
      const message = `Request is in final state '${current.status}' and can no longer change status.`;
      throw conflict(message, [{ field: 'status', message }]);
    }

    // Conflict: well formed, but not reachable from where this request stands.
    if (!canTransition(current.status, next)) {
      const message = `Cannot change status from '${current.status}' to '${next}'.`;
      throw conflict(message, [{ field: 'status', message }]);
    }

    // Bad input: approving assigns a spot, so one has to be supplied.
    if (next === 'approved' && (typeof spot !== 'string' || spot.trim() === '')) {
      throw validationFailed([
        {
          field: 'parkingSpotId',
          message: 'parkingSpotId is required when approving a request.',
        },
      ]);
    }

    const updated: ParkingRequest = {
      ...current,
      status: next,
      ...(next === 'approved' ? { parkingSpotId: spot as string } : {}),
    };

    const stored = await this.repository.update(updated);

    // Only reachable if the request was removed between the read above and this write.
    if (!stored) {
      throw notFound(id);
    }

    return stored;
  }

  async deleteRequest(id: string): Promise<void> {
    const removed = await this.repository.delete(id);

    if (!removed) {
      throw notFound(id);
    }
  }
}
