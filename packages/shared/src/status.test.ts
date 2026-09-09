import { describe, expect, it } from 'vitest';

import {
  INITIAL_STATUS,
  allowedTransitionsFrom,
  canTransition,
  isFinalStatus,
} from './status.js';
import { PARKING_STATUSES, type ParkingStatus } from './types.js';

/**
 * The rules as the case study states them, written out independently of the
 * table in status.ts. If the two ever disagree, one of them is wrong - which
 * is the point of restating them here rather than importing the table.
 */
const LEGAL_TRANSITIONS: ReadonlyArray<[ParkingStatus, ParkingStatus]> = [
  ['pending', 'approved'],
  ['pending', 'rejected'],
  ['approved', 'checked_in'],
  ['checked_in', 'checked_out'],
];

const FINAL_STATUSES: readonly ParkingStatus[] = ['rejected', 'checked_out'];

function isLegal(from: ParkingStatus, to: ParkingStatus): boolean {
  return LEGAL_TRANSITIONS.some(([f, t]) => f === from && t === to);
}

/** Every status reachable from `start` by following one or more transitions. */
function reachableFrom(start: ParkingStatus): Set<ParkingStatus> {
  const seen = new Set<ParkingStatus>();
  const stack: ParkingStatus[] = [...allowedTransitionsFrom(start)];

  while (stack.length > 0) {
    const status = stack.pop() as ParkingStatus;

    if (seen.has(status)) {
      continue;
    }

    seen.add(status);
    stack.push(...allowedTransitionsFrom(status));
  }

  return seen;
}

describe('canTransition', () => {
  // Every possible move, not only the legal ones: 5 statuses squared.
  const everyPair: Array<[ParkingStatus, ParkingStatus]> = PARKING_STATUSES.flatMap(
    (from) => PARKING_STATUSES.map((to): [ParkingStatus, ParkingStatus] => [from, to]),
  );

  it('checks all 25 possible moves', () => {
    expect(everyPair).toHaveLength(PARKING_STATUSES.length ** 2);
  });

  it.each(everyPair)('%s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(isLegal(from, to));
  });
});

describe('allowedTransitionsFrom', () => {
  it('offers both decisions from pending', () => {
    expect([...allowedTransitionsFrom('pending')].sort()).toEqual(['approved', 'rejected']);
  });

  it.each(FINAL_STATUSES)('offers nothing from %s', (status) => {
    expect(allowedTransitionsFrom(status)).toHaveLength(0);
  });

  it('agrees with canTransition for every status', () => {
    for (const from of PARKING_STATUSES) {
      for (const to of PARKING_STATUSES) {
        expect(allowedTransitionsFrom(from).includes(to)).toBe(canTransition(from, to));
      }
    }
  });
});

describe('isFinalStatus', () => {
  it.each(PARKING_STATUSES)('%s', (status) => {
    expect(isFinalStatus(status)).toBe(FINAL_STATUSES.includes(status));
  });

  it('is derived from the table rather than a separate list', () => {
    for (const status of PARKING_STATUSES) {
      expect(isFinalStatus(status)).toBe(allowedTransitionsFrom(status).length === 0);
    }
  });
});

describe('the transition table as a whole', () => {
  it('has an entry for every status', () => {
    for (const status of PARKING_STATUSES) {
      expect(allowedTransitionsFrom(status)).toBeDefined();
    }
  });

  it('only ever points at real statuses', () => {
    for (const from of PARKING_STATUSES) {
      for (const to of allowedTransitionsFrom(from)) {
        expect(PARKING_STATUSES).toContain(to);
      }
    }
  });

  it('never lets a status transition to itself', () => {
    for (const status of PARKING_STATUSES) {
      expect(allowedTransitionsFrom(status)).not.toContain(status);
    }
  });

  it('has no cycles, so a request cannot loop forever', () => {
    for (const status of PARKING_STATUSES) {
      expect(reachableFrom(status).has(status)).toBe(false);
    }
  });

  it('lets every status reach a final state, so none gets stuck', () => {
    for (const status of PARKING_STATUSES) {
      const endsSomewhere =
        isFinalStatus(status) || [...reachableFrom(status)].some(isFinalStatus);

      expect(endsSomewhere).toBe(true);
    }
  });

  it('leaves no status unreachable except the initial one', () => {
    const reachableFromAnywhere = new Set<ParkingStatus>(
      PARKING_STATUSES.flatMap((status) => [...allowedTransitionsFrom(status)]),
    );

    for (const status of PARKING_STATUSES) {
      if (status === INITIAL_STATUS) {
        continue;
      }

      expect(reachableFromAnywhere).toContain(status);
    }
  });
});

describe('INITIAL_STATUS', () => {
  it('is pending', () => {
    expect(INITIAL_STATUS).toBe('pending');
  });

  it('is not final, so a new request always has somewhere to go', () => {
    expect(isFinalStatus(INITIAL_STATUS)).toBe(false);
  });
});
