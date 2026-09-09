/**
 * Domain types for parking requests.
 *
 * These are shared by the API and the mobile app so both sides describe the
 * same domain with the same names.
 */

/** Kind of truck the request is for. */
export type TruckType = 'solo' | 'semi' | 'tanker';

/** Every state a request can be in. */
export type ParkingStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'checked_in'
  | 'checked_out';

/** Runtime lists, so validation can check untrusted input against them. */
export const TRUCK_TYPES: readonly TruckType[] = ['solo', 'semi', 'tanker'];

export const PARKING_STATUSES: readonly ParkingStatus[] = [
  'pending',
  'approved',
  'rejected',
  'checked_in',
  'checked_out',
];

/** A parking request as stored and returned by the API. */
export interface ParkingRequest {
  /** Unique identifier, e.g. `parking_3f2a...`. */
  id: string;
  driverName: string;
  licensePlate: string;
  truckType: TruckType;
  /** Requested check-in time, ISO 8601. */
  requestedFrom: string;
  /** Requested check-out time, ISO 8601. */
  requestedUntil: string;
  status: ParkingStatus;
  /** Assigned spot. Normally set when the request is approved. */
  parkingSpotId?: string;
  note?: string;
}

/**
 * Fields a client may supply when creating a request.
 *
 * `id` and `status` are deliberately absent: the server assigns the id and
 * every request starts as `pending`, so a client cannot create a
 * pre-approved request.
 */
export interface CreateParkingRequestInput {
  driverName: string;
  licensePlate: string;
  truckType: TruckType;
  requestedFrom: string;
  requestedUntil: string;
  note?: string;
}

/**
 * Fields a client may supply when changing a status.
 *
 * `parkingSpotId` travels with the change because it is required by the
 * transition into `approved`.
 */
export interface UpdateParkingStatusInput {
  status: ParkingStatus;
  parkingSpotId?: string;
}
