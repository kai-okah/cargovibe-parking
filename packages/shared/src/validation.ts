/**
 * Validation for untrusted input.
 *
 * Every function here returns a list of problems instead of throwing, so a
 * caller can report all of them at once rather than one per round trip.
 * An empty array means valid.
 */

import {
  PARKING_STATUSES,
  TRUCK_TYPES,
  type ParkingStatus,
  type TruckType,
} from './types.js';
import { canTransition, isFinalStatus } from './status.js';

/** A single validation problem, addressed to the field that caused it. */
export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Shape of an ISO 8601 date-time, e.g. `2026-09-09T18:00:00Z`.
 * Requires an explicit timezone so two clients cannot disagree about what
 * "18:00" meant.
 */
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Checks shape and validity. The regex alone would accept `2026-02-31T10:00:00Z`;
 * `Date.parse` returns NaN for it. Both checks are needed.
 */
function isIsoDateTime(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    ISO_DATE_TIME.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isTruckType(value: unknown): value is TruckType {
  return TRUCK_TYPES.includes(value as TruckType);
}

export function isParkingStatus(value: unknown): value is ParkingStatus {
  return PARKING_STATUSES.includes(value as ParkingStatus);
}

/**
 * Validates the body of a "create parking request" call.
 *
 * `input` is `unknown` because it arrives as parsed JSON and nothing has
 * checked it yet - claiming any richer type here would be a lie.
 */
export function validateCreateRequest(input: unknown): ValidationError[] {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return [{ field: 'body', message: 'Request body must be a JSON object.' }];
  }

  const body = input as Record<string, unknown>;
  const errors: ValidationError[] = [];

  if (!isNonEmptyString(body.driverName)) {
    errors.push({ field: 'driverName', message: 'driverName is required.' });
  }

  if (!isNonEmptyString(body.licensePlate)) {
    errors.push({ field: 'licensePlate', message: 'licensePlate is required.' });
  }

  if (!isTruckType(body.truckType)) {
    errors.push({
      field: 'truckType',
      message: `truckType must be one of: ${TRUCK_TYPES.join(', ')}.`,
    });
  }

  if (!isIsoDateTime(body.requestedFrom)) {
    errors.push({
      field: 'requestedFrom',
      message: 'requestedFrom must be an ISO 8601 date-time with a timezone.',
    });
  }

  if (!isIsoDateTime(body.requestedUntil)) {
    errors.push({
      field: 'requestedUntil',
      message: 'requestedUntil must be an ISO 8601 date-time with a timezone.',
    });
  }

  // Only compare the two once both are known to be real dates - otherwise this
  // would report a confusing ordering error on top of a parse error.
  if (isIsoDateTime(body.requestedFrom) && isIsoDateTime(body.requestedUntil)) {
    if (Date.parse(body.requestedUntil) <= Date.parse(body.requestedFrom)) {
      errors.push({
        field: 'requestedUntil',
        message: 'requestedUntil must be later than requestedFrom.',
      });
    }
  }

  if (body.note !== undefined && typeof body.note !== 'string') {
    errors.push({ field: 'note', message: 'note must be a string when provided.' });
  }

  return errors;
}

/**
 * Validates a requested status change against the status machine.
 *
 * Checks run most-specific first so the caller gets the most useful message:
 * "this request is finished" is more helpful than "that transition is illegal".
 */
export function validateStatusChange(
  current: ParkingStatus,
  next: unknown,
  parkingSpotId: unknown,
): ValidationError[] {
  if (!isParkingStatus(next)) {
    return [
      {
        field: 'status',
        message: `status must be one of: ${PARKING_STATUSES.join(', ')}.`,
      },
    ];
  }

  if (isFinalStatus(current)) {
    return [
      {
        field: 'status',
        message: `Request is in final state '${current}' and can no longer change status.`,
      },
    ];
  }

  if (!canTransition(current, next)) {
    return [
      {
        field: 'status',
        message: `Cannot change status from '${current}' to '${next}'.`,
      },
    ];
  }

  // The case study requires a spot to be assigned at the moment of approval.
  if (next === 'approved' && !isNonEmptyString(parkingSpotId)) {
    return [
      {
        field: 'parkingSpotId',
        message: 'parkingSpotId is required when approving a request.',
      },
    ];
  }

  return [];
}
