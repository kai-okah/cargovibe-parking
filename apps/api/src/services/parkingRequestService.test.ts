import type { ParkingRequest } from '@cargovibe/shared';
import { beforeEach, describe, expect, it } from 'vitest';

import { AppError } from '../errors/appError.js';
import { InMemoryParkingRequestRepository } from '../repository/inMemoryParkingRequestRepository.js';
import { ParkingRequestService } from './parkingRequestService.js';

function stored(id: string, overrides: Partial<ParkingRequest> = {}): ParkingRequest {
  return {
    id,
    driverName: 'Hans Bauer',
    licensePlate: 'HH-CV 1234',
    truckType: 'semi',
    requestedFrom: '2026-10-01T08:00:00Z',
    requestedUntil: '2026-10-01T20:00:00Z',
    status: 'pending',
    ...overrides,
  };
}

function validCreateInput(): Record<string, unknown> {
  return {
    driverName: 'Miriam Kessler',
    licensePlate: 'MS-TR 890',
    truckType: 'solo',
    requestedFrom: '2026-11-02T06:00:00Z',
    requestedUntil: '2026-11-02T18:00:00Z',
  };
}

/** Runs a call that is expected to fail and returns the AppError it threw. */
async function failureFrom(call: () => Promise<unknown>): Promise<AppError> {
  try {
    await call();
  } catch (error) {
    if (error instanceof AppError) {
      return error;
    }

    throw error;
  }

  throw new Error('Expected the call to fail, but it succeeded.');
}

describe('ParkingRequestService', () => {
  let service: ParkingRequestService;

  beforeEach(() => {
    service = new ParkingRequestService(
      new InMemoryParkingRequestRepository([
        stored('pending-one'),
        stored('approved-one', { status: 'approved', parkingSpotId: 'A-12' }),
        stored('checked-in-one', { status: 'checked_in', parkingSpotId: 'B-04' }),
        stored('checked-out-one', { status: 'checked_out', parkingSpotId: 'C-01' }),
        stored('rejected-one', { status: 'rejected' }),
      ]),
    );
  });

  describe('listRequests', () => {
    it('returns everything stored', async () => {
      expect(await service.listRequests()).toHaveLength(5);
    });
  });

  describe('getRequest', () => {
    it('returns a stored request', async () => {
      expect(await service.getRequest('pending-one')).toMatchObject({ id: 'pending-one' });
    });

    it('turns a missing request into NOT_FOUND', async () => {
      const failure = await failureFrom(() => service.getRequest('nope'));

      expect(failure.code).toBe('NOT_FOUND');
      expect(failure.message).toContain('nope');
    });
  });

  describe('createRequest', () => {
    it('stores the request and makes it retrievable', async () => {
      const created = await service.createRequest(validCreateInput());

      expect(await service.getRequest(created.id)).toMatchObject({ id: created.id });
      expect(await service.listRequests()).toHaveLength(6);
    });

    it('assigns a prefixed id the client did not supply', async () => {
      const created = await service.createRequest(validCreateInput());

      expect(created.id).toMatch(/^parking_[0-9a-f-]{36}$/);
    });

    it('gives every request a different id', async () => {
      const first = await service.createRequest(validCreateInput());
      const second = await service.createRequest(validCreateInput());

      expect(first.id).not.toBe(second.id);
    });

    it('always starts a request as pending', async () => {
      const created = await service.createRequest(validCreateInput());

      expect(created.status).toBe('pending');
    });

    it('ignores a status the client tries to supply, so nobody can self-approve', async () => {
      const created = await service.createRequest({
        ...validCreateInput(),
        status: 'approved',
        parkingSpotId: 'A-99',
      });

      expect(created.status).toBe('pending');
      expect(created.parkingSpotId).toBeUndefined();
    });

    it('ignores an id the client tries to supply', async () => {
      const created = await service.createRequest({
        ...validCreateInput(),
        id: 'chosen-by-the-client',
      });

      expect(created.id).not.toBe('chosen-by-the-client');
    });

    it('keeps a note when one is given', async () => {
      const created = await service.createRequest({ ...validCreateInput(), note: 'ADR Klasse 3' });

      expect(created.note).toBe('ADR Klasse 3');
    });

    it('leaves note absent rather than undefined when none is given', async () => {
      const created = await service.createRequest(validCreateInput());

      expect('note' in created).toBe(false);
    });

    it('rejects bad input as VALIDATION and lists every problem', async () => {
      const failure = await failureFrom(() => service.createRequest({ driverName: 'Hans' }));

      expect(failure.code).toBe('VALIDATION');
      expect(failure.details?.map((detail) => detail.field)).toEqual([
        'licensePlate',
        'truckType',
        'requestedFrom',
        'requestedUntil',
      ]);
    });

    it('stores nothing when validation fails', async () => {
      await failureFrom(() => service.createRequest({ driverName: 'Hans' }));

      expect(await service.listRequests()).toHaveLength(5);
    });
  });

  describe('updateStatus', () => {
    it('applies a legal transition and persists it', async () => {
      const updated = await service.updateStatus('approved-one', { status: 'checked_in' });

      expect(updated.status).toBe('checked_in');
      expect(await service.getRequest('approved-one')).toMatchObject({ status: 'checked_in' });
    });

    it('records the spot given at approval', async () => {
      const updated = await service.updateStatus('pending-one', {
        status: 'approved',
        parkingSpotId: 'D-07',
      });

      expect(updated).toMatchObject({ status: 'approved', parkingSpotId: 'D-07' });
    });

    it('keeps the assigned spot through later transitions', async () => {
      const updated = await service.updateStatus('approved-one', { status: 'checked_in' });

      expect(updated.parkingSpotId).toBe('A-12');
    });

    it('leaves the other fields untouched', async () => {
      const before = await service.getRequest('pending-one');
      const after = await service.updateStatus('pending-one', { status: 'rejected' });

      expect(after).toMatchObject({
        driverName: before.driverName,
        licensePlate: before.licensePlate,
        requestedFrom: before.requestedFrom,
        requestedUntil: before.requestedUntil,
      });
    });

    it('walks the whole lifecycle', async () => {
      await service.updateStatus('pending-one', { status: 'approved', parkingSpotId: 'E-01' });
      await service.updateStatus('pending-one', { status: 'checked_in' });
      const final = await service.updateStatus('pending-one', { status: 'checked_out' });

      expect(final.status).toBe('checked_out');
    });

    describe('failures', () => {
      it('is NOT_FOUND for an unknown request', async () => {
        const failure = await failureFrom(() =>
          service.updateStatus('nope', { status: 'approved', parkingSpotId: 'A-1' }),
        );

        expect(failure.code).toBe('NOT_FOUND');
      });

      it('checks the request exists before looking at the body', async () => {
        // A missing request outranks a malformed body: the id is the more
        // fundamental problem.
        const failure = await failureFrom(() => service.updateStatus('nope', 'not an object'));

        expect(failure.code).toBe('NOT_FOUND');
      });

      it.each([
        ['a string', 'approved'],
        ['null', null],
        ['an array', ['approved']],
      ])('is VALIDATION when the body is %s', async (_label, body) => {
        const failure = await failureFrom(() => service.updateStatus('pending-one', body));

        expect(failure.code).toBe('VALIDATION');
      });

      it('is VALIDATION for a status that does not exist', async () => {
        const failure = await failureFrom(() =>
          service.updateStatus('pending-one', { status: 'banana' }),
        );

        expect(failure.code).toBe('VALIDATION');
        expect(failure.details?.[0]?.field).toBe('status');
      });

      it('is VALIDATION when approving without a spot', async () => {
        const failure = await failureFrom(() =>
          service.updateStatus('pending-one', { status: 'approved' }),
        );

        expect(failure.code).toBe('VALIDATION');
        expect(failure.details?.[0]?.field).toBe('parkingSpotId');
      });

      it('is VALIDATION when approving with a blank spot', async () => {
        const failure = await failureFrom(() =>
          service.updateStatus('pending-one', { status: 'approved', parkingSpotId: '  ' }),
        );

        expect(failure.code).toBe('VALIDATION');
      });

      it('is CONFLICT for a transition that is not reachable from here', async () => {
        const failure = await failureFrom(() =>
          service.updateStatus('pending-one', { status: 'checked_in' }),
        );

        expect(failure.code).toBe('CONFLICT');
      });

      it.each(['checked-out-one', 'rejected-one'])(
        'is CONFLICT for %s, which is already final',
        async (id) => {
          const failure = await failureFrom(() =>
            service.updateStatus(id, { status: 'approved', parkingSpotId: 'A-1' }),
          );

          expect(failure.code).toBe('CONFLICT');
          expect(failure.message).toContain('final state');
        },
      );

      it('changes nothing when it refuses', async () => {
        await failureFrom(() => service.updateStatus('pending-one', { status: 'checked_in' }));

        expect(await service.getRequest('pending-one')).toMatchObject({ status: 'pending' });
      });
    });
  });

  describe('deleteRequest', () => {
    it('removes the request', async () => {
      await service.deleteRequest('pending-one');

      expect(await service.listRequests()).toHaveLength(4);
    });

    it('is NOT_FOUND when there was nothing to remove', async () => {
      const failure = await failureFrom(() => service.deleteRequest('nope'));

      expect(failure.code).toBe('NOT_FOUND');
    });

    it('is NOT_FOUND on a second delete of the same request', async () => {
      await service.deleteRequest('pending-one');
      const failure = await failureFrom(() => service.deleteRequest('pending-one'));

      expect(failure.code).toBe('NOT_FOUND');
    });

    it('removes final requests too, since deletion is not a status change', async () => {
      await service.deleteRequest('checked-out-one');

      expect(await service.listRequests()).toHaveLength(4);
    });
  });

  describe('the injected repository', () => {
    it('is the only place data lives, so a fresh one starts empty', async () => {
      const isolated = new ParkingRequestService(new InMemoryParkingRequestRepository());

      expect(await isolated.listRequests()).toEqual([]);
    });
  });
});
