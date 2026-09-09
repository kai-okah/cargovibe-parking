/**
 * Storage contract for parking requests.
 * Declares WHAT storage must be able to do, never HOW.
 */

import type { ParkingRequest } from '@cargovibe/shared';

export interface ParkingRequestRepository {

  /**
   * Every stored request.
   * Implementations return a copy, never their own storage, so callers
   * cannot mutate the data behind the repository's back.
   */
  findAll(): Promise<ParkingRequest[]>;

  /**
   * One request by id, or undefined when none exists.
   * Absence is a normal answer here, not an error.
   */
  findById(id: string): Promise<ParkingRequest | undefined>;

  /**
   * Stores a fully formed request and returns it as stored.
   * The caller supplies the id and initial status - those are domain rules.
   */
  create(request: ParkingRequest): Promise<ParkingRequest>;

  /**
   * Replaces the stored request sharing this id and returns the result,
   * or undefined when no request with that id exists.
   * Whole-object replacement, so merge logic stays out of storage.
   */
  update(request: ParkingRequest): Promise<ParkingRequest | undefined>;

  /**
   * Removes the request with this id.
   * true when something was removed, false when there was nothing to remove.
   */
  delete(id: string): Promise<boolean>;
}
