/**
 * Validation for untrusted input.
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
 * Requires an explicit timezone
 */
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * True when the calendar date in an ISO string actually exists.
 *
 * `Date.parse` does NOT reject impossible days - it silently rolls them over,
 * so `2026-02-31` becomes 2026-03-03 and a request is stored three days from
 * the date the client asked for. Building the date from its parts and checking
 * it comes back unchanged catches that.
 *
 * Only the year/month/day triple is checked, because a timestamp with a
 * `+02:00` offset legitimately falls on a different UTC date - comparing the
 * whole instant would reject valid input. February 31st is impossible in
 * every timezone.
 */
function hasRealCalendarDate(value: string): boolean {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T/.exec(value);
  if (!parts) {
    return false;
  }

  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);

  const probe = new Date(Date.UTC(year, month - 1, day));

  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Checks shape, then that the date exists, then that it parses.
 *
 * All three are needed: the regex accepts `2026-02-31`, `Date.parse` accepts
 * it too (by rolling it over), and only the calendar check rejects it.
 */
function isIsoDateTime(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    ISO_DATE_TIME.test(value) &&
    hasRealCalendarDate(value) &&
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
      message:
        'requestedFrom must be an ISO 8601 date-time with a timezone, ' +
        'format YYYY-MM-DDTHH:MM:SSZ.',
    });
  }

  if (!isIsoDateTime(body.requestedUntil)) {
    errors.push({
      field: 'requestedUntil',
      message:
        'requestedUntil must be an ISO 8601 date-time with a timezone, ' +
        'format YYYY-MM-DDTHH:MM:SSZ.',
    });
  }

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
