/**
 * The parking request status machine.
 */

import type { ParkingStatus } from './types.js';

/**
 * Which statuses each status may move to.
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

/** True when a request in this status can never change status again.*/
export function isFinalStatus(status: ParkingStatus): boolean {
  return ALLOWED_TRANSITIONS[status].length === 0;
}

/** The status every new request starts in. */
export const INITIAL_STATUS: ParkingStatus = 'pending';
