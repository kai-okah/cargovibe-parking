/**
 * The parking request status machine.
 *
 * This table is the single source of truth for which status changes are legal.
 * The API imports it to enforce transitions; the mobile app imports it to decide
 * which action buttons to render. Neither side can drift from the other.
 */

import type { ParkingStatus } from './types.js';

/**
 * Which statuses each status may move to.
 *
 * A status with an empty list is final.
 *
 *   pending ─┬─> approved ──> checked_in ──> checked_out
 *            └─> rejected
 */
const ALLOWED_TRANSITIONS: Readonly<Record<ParkingStatus, readonly ParkingStatus[]>> = {
  pending: ['approved', 'rejected'],
  approved: ['checked_in'],
  checked_in: ['checked_out'],
  rejected: [],
  checked_out: [],
};

/** Statuses that `status` may legally move to. Empty when `status` is final. */
export function allowedTransitionsFrom(status: ParkingStatus): readonly ParkingStatus[] {
  return ALLOWED_TRANSITIONS[status];
}

/** True when moving `from` -> `to` is a legal transition. */
export function canTransition(from: ParkingStatus, to: ParkingStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * True when a request in this status can never change status again.
 *
 * Derived from the table rather than a second hardcoded list of
 * `rejected` / `checked_out`, which could drift out of sync with it.
 * "Final" means exactly "has no way out".
 */
export function isFinalStatus(status: ParkingStatus): boolean {
  return ALLOWED_TRANSITIONS[status].length === 0;
}

/** The status every new request starts in. */
export const INITIAL_STATUS: ParkingStatus = 'pending';
