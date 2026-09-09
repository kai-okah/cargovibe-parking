/**
 * In-memory implementation of the storage contract.
 * Data lives in a Map for the lifetime of the Functions host process and is lost on restart.
 */

import type { ParkingRequest } from '@cargovibe/shared';
import type { ParkingRequestRepository } from './parkingRequestRepository.js';

export class InMemoryParkingRequestRepository implements ParkingRequestRepository {
  
  private readonly requests: Map<string, ParkingRequest>;

  constructor(seed: readonly ParkingRequest[] = []) {
    this.requests = new Map(seed.map((request) => [request.id, request]));
  }

  async findAll(): Promise<ParkingRequest[]> {
    // Spread builds a new array, so a caller cannot mutate our storage.
    return [...this.requests.values()];
  }

  async findById(id: string): Promise<ParkingRequest | undefined> {
    return this.requests.get(id);
  }

  async create(request: ParkingRequest): Promise<ParkingRequest> {
    this.requests.set(request.id, request);
    return request;
  }

  async update(request: ParkingRequest): Promise<ParkingRequest | undefined> {
    if (!this.requests.has(request.id)) {
      return undefined;
    }

    this.requests.set(request.id, request);
    return request;
  }

  async delete(id: string): Promise<boolean> {
    return this.requests.delete(id);
  }
}
