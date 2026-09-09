import type { ParkingRequest } from '@cargovibe/shared';
import { beforeEach, describe, expect, it } from 'vitest';

import { InMemoryParkingRequestRepository } from './inMemoryParkingRequestRepository.js';

function request(id: string, overrides: Partial<ParkingRequest> = {}): ParkingRequest {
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

describe('InMemoryParkingRequestRepository', () => {
  let repository: InMemoryParkingRequestRepository;

  beforeEach(() => {
    repository = new InMemoryParkingRequestRepository([request('a'), request('b')]);
  });

  describe('construction', () => {
    it('starts empty when given no seed, so tests control the contents', async () => {
      expect(await new InMemoryParkingRequestRepository().findAll()).toEqual([]);
    });

    it('holds everything it was seeded with', async () => {
      expect(await repository.findAll()).toHaveLength(2);
    });
  });

  describe('findAll', () => {
    it('returns a copy, so a caller cannot add to the store', async () => {
      const listing = await repository.findAll();
      listing.push(request('smuggled'));

      expect(await repository.findAll()).toHaveLength(2);
    });

    it('shares the stored objects, so mutating one reaches the store (known limitation)', async () => {
      const [first] = await repository.findAll();
      first!.driverName = 'Someone Else';

      expect((await repository.findById('a'))?.driverName).toBe('Someone Else');
    });
  });

  describe('findById', () => {
    it('finds a stored request', async () => {
      expect(await repository.findById('a')).toMatchObject({ id: 'a' });
    });

    it('answers undefined for an unknown id rather than throwing', async () => {
      expect(await repository.findById('nope')).toBeUndefined();
    });
  });

  describe('create', () => {
    it('stores the request and hands it back', async () => {
      const created = await repository.create(request('c'));

      expect(created.id).toBe('c');
      expect(await repository.findById('c')).toMatchObject({ id: 'c' });
    });
  });

  describe('update', () => {
    it('replaces the stored request', async () => {
      await repository.update(request('a', { status: 'approved', parkingSpotId: 'A-12' }));

      expect(await repository.findById('a')).toMatchObject({
        status: 'approved',
        parkingSpotId: 'A-12',
      });
    });

    it('answers undefined for an id that is not stored', async () => {
      expect(await repository.update(request('nope'))).toBeUndefined();
    });

    it('does not create the request it failed to find', async () => {
      await repository.update(request('nope'));

      expect(await repository.findAll()).toHaveLength(2);
    });

    it('cannot resurrect a deleted request', async () => {
      await repository.delete('a');

      expect(await repository.update(request('a'))).toBeUndefined();
      expect(await repository.findAll()).toHaveLength(1);
    });
  });

  describe('delete', () => {
    it('reports true and removes the request', async () => {
      expect(await repository.delete('a')).toBe(true);
      expect(await repository.findById('a')).toBeUndefined();
    });

    it('reports false when there was nothing to remove', async () => {
      expect(await repository.delete('nope')).toBe(false);
    });

    it('leaves the other requests alone', async () => {
      await repository.delete('a');

      expect(await repository.findAll()).toHaveLength(1);
      expect(await repository.findById('b')).toBeDefined();
    });
  });

  describe('isolation between instances', () => {
    it('does not share state with another repository', async () => {
      const other = new InMemoryParkingRequestRepository();
      await other.create(request('only-here'));

      expect(await repository.findById('only-here')).toBeUndefined();
    });
  });
});
