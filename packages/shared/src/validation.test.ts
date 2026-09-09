import { describe, expect, it } from 'vitest';

import { TRUCK_TYPES, type TruckType } from './types.js';
import { validateCreateRequest, validateStatusChange } from './validation.js';

/** A payload with nothing wrong with it, to be broken one field at a time. */
function validCreate(): Record<string, unknown> {
  return {
    driverName: 'Hans Bauer',
    licensePlate: 'HH-CV 1234',
    truckType: 'semi',
    requestedFrom: '2026-10-01T08:00:00Z',
    requestedUntil: '2026-10-01T20:00:00Z',
  };
}

const fieldsWithErrors = (input: unknown): string[] =>
  validateCreateRequest(input).map((error) => error.field);

describe('validateCreateRequest', () => {
  it('accepts a complete payload', () => {
    expect(validateCreateRequest(validCreate())).toEqual([]);
  });

  it('accepts an optional note', () => {
    expect(validateCreateRequest({ ...validCreate(), note: 'Gefahrgut' })).toEqual([]);
  });

  it('ignores fields it does not know about', () => {
    expect(validateCreateRequest({ ...validCreate(), somethingElse: 42 })).toEqual([]);
  });

  describe('body shape', () => {
    it.each([
      ['a string', 'not an object'],
      ['a number', 42],
      ['null', null],
      ['an array', [{ ...validCreate() }]],
    ])('rejects %s with a single body error', (_label, input) => {
      expect(fieldsWithErrors(input)).toEqual(['body']);
    });
  });

  describe('required fields', () => {
    it('reports every missing field at once rather than one per attempt', () => {
      expect(fieldsWithErrors({ driverName: 'Hans' })).toEqual([
        'licensePlate',
        'truckType',
        'requestedFrom',
        'requestedUntil',
      ]);
    });

    it.each(['driverName', 'licensePlate'])('rejects a blank %s', (field) => {
      expect(fieldsWithErrors({ ...validCreate(), [field]: '   ' })).toContain(field);
    });
  });

  describe('truckType', () => {
    it.each(TRUCK_TYPES)('accepts %s', (truckType: TruckType) => {
      expect(validateCreateRequest({ ...validCreate(), truckType })).toEqual([]);
    });

    it('rejects a type the yard does not handle', () => {
      expect(fieldsWithErrors({ ...validCreate(), truckType: 'spaceship' })).toEqual([
        'truckType',
      ]);
    });
  });

  describe('the requested window', () => {
    it('rejects an end before the start', () => {
      expect(
        fieldsWithErrors({
          ...validCreate(),
          requestedFrom: '2026-10-01T20:00:00Z',
          requestedUntil: '2026-10-01T08:00:00Z',
        }),
      ).toEqual(['requestedUntil']);
    });

    it('rejects a zero-length window', () => {
      const sameMoment = '2026-10-01T08:00:00Z';

      expect(
        fieldsWithErrors({
          ...validCreate(),
          requestedFrom: sameMoment,
          requestedUntil: sameMoment,
        }),
      ).toEqual(['requestedUntil']);
    });

    it('does not add an ordering complaint on top of an unparseable date', () => {
      const errors = fieldsWithErrors({
        ...validCreate(),
        requestedFrom: 'tomorrow',
        requestedUntil: 'later',
      });

      // One complaint per bad field, not a third about their order.
      expect(errors).toEqual(['requestedFrom', 'requestedUntil']);
    });
  });

  describe('ISO 8601 handling', () => {
    it.each([
      ['UTC', '2026-10-01T08:00:00Z'],
      ['a positive offset', '2026-10-01T08:00:00+02:00'],
      ['a negative offset', '2026-10-01T08:00:00-05:00'],
      ['no seconds', '2026-10-01T08:00Z'],
      ['fractional seconds', '2026-10-01T08:00:00.123Z'],
    ])('accepts %s', (_label, requestedFrom) => {
      expect(validateCreateRequest({ ...validCreate(), requestedFrom })).toEqual([]);
    });

    it.each([
      ['a date with no time', '2026-10-01'],
      ['no timezone at all', '2026-10-01T08:00:00'],
      ['a European format', '01/10/2026'],
      ['prose', 'next Tuesday'],
      ['an empty string', ''],
    ])('rejects %s', (_label, requestedFrom) => {
      expect(fieldsWithErrors({ ...validCreate(), requestedFrom })).toContain('requestedFrom');
    });
  });

  /**
   * Regression: Date.parse does not reject out-of-range days, it rolls them
   * over, so 2026-02-31 silently became 2026-03-03 and a request would be
   * stored three days from the date the client asked for.
   */
  describe('impossible calendar dates', () => {
    it.each([
      ['February 31st', '2026-02-31T08:00:00Z'],
      ['April 31st', '2026-04-31T08:00:00Z'],
      ['February 29th in a non-leap year', '2026-02-29T08:00:00Z'],
      ['month 13', '2026-13-01T08:00:00Z'],
      ['day zero', '2026-10-00T08:00:00Z'],
    ])('rejects %s', (_label, requestedFrom) => {
      expect(fieldsWithErrors({ ...validCreate(), requestedFrom })).toContain('requestedFrom');
    });

    // Both ends move together, so the window stays in order and the only
    // thing under test is whether the calendar date exists.
    it.each([
      ['February 29th in a leap year', '2028-02-29T08:00:00Z', '2028-02-29T20:00:00Z'],
      ['the last day of a 31-day month', '2026-10-31T08:00:00Z', '2026-10-31T20:00:00Z'],
      ['the last day of a 30-day month', '2026-04-30T08:00:00Z', '2026-04-30T20:00:00Z'],
      ['a leap day in a century leap year', '2400-02-29T08:00:00Z', '2400-02-29T20:00:00Z'],
    ])('still accepts %s', (_label, requestedFrom, requestedUntil) => {
      expect(
        validateCreateRequest({ ...validCreate(), requestedFrom, requestedUntil }),
      ).toEqual([]);
    });

    it('rejects February 29th in a century non-leap year', () => {
      expect(
        fieldsWithErrors({
          ...validCreate(),
          requestedFrom: '2100-02-29T08:00:00Z',
          requestedUntil: '2100-02-29T20:00:00Z',
        }),
      ).toContain('requestedFrom');
    });
  });

  describe('note', () => {
    it('rejects a note that is not text', () => {
      expect(fieldsWithErrors({ ...validCreate(), note: 42 })).toEqual(['note']);
    });
  });
});

describe('validateStatusChange', () => {
  it('accepts a legal transition', () => {
    expect(validateStatusChange('approved', 'checked_in', undefined)).toEqual([]);
  });

  it('accepts an approval that names a spot', () => {
    expect(validateStatusChange('pending', 'approved', 'A-12')).toEqual([]);
  });

  it('rejects an approval with no spot', () => {
    expect(validateStatusChange('pending', 'approved', undefined)).toMatchObject([
      { field: 'parkingSpotId' },
    ]);
  });

  it('rejects an approval with a blank spot', () => {
    expect(validateStatusChange('pending', 'approved', '   ')).toMatchObject([
      { field: 'parkingSpotId' },
    ]);
  });

  it('rejects a status that does not exist', () => {
    expect(validateStatusChange('pending', 'banana', undefined)).toMatchObject([
      { field: 'status' },
    ]);
  });

  it.each(['rejected', 'checked_out'] as const)(
    'refuses to move a %s request and says it is finished',
    (current) => {
      const [error] = validateStatusChange(current, 'checked_in', undefined);

      expect(error?.message).toContain('final state');
    },
  );

  it('names both ends when a transition is simply not reachable', () => {
    const [error] = validateStatusChange('pending', 'checked_in', undefined);

    expect(error?.message).toContain('pending');
    expect(error?.message).toContain('checked_in');
  });

  it('reports being finished before reporting an illegal move', () => {
    // Both are true for a final request; the more useful message wins.
    const [error] = validateStatusChange('checked_out', 'approved', undefined);

    expect(error?.message).toContain('final state');
  });
});
