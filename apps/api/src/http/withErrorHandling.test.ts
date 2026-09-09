import type { HttpHandler, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { beforeEach, describe, expect, it } from 'vitest';

import { AppError, conflict, notFound, validationFailed } from '../errors/appError.js';
import { withErrorHandling } from './withErrorHandling.js';

let logged: unknown[][];

/** Just enough InvocationContext to capture what the wrapper logs. */
function fakeContext(): InvocationContext {
  return {
    error: (...args: unknown[]) => {
      logged.push(args);
    },
  } as unknown as InvocationContext;
}

async function respondTo(handler: HttpHandler): Promise<HttpResponseInit> {
  const wrapped = withErrorHandling(handler);

  return (await wrapped({} as HttpRequest, fakeContext())) as HttpResponseInit;
}

const throwing = (error: unknown): HttpHandler => async () => {
  throw error;
};

beforeEach(() => {
  logged = [];
});

describe('withErrorHandling', () => {
  describe('when the handler succeeds', () => {
    it('passes the response through untouched', async () => {
      const response = await respondTo(async () => ({
        status: 201,
        headers: { Location: '/api/parking-requests/parking_1' },
        jsonBody: { id: 'parking_1' },
      }));

      expect(response).toEqual({
        status: 201,
        headers: { Location: '/api/parking-requests/parking_1' },
        jsonBody: { id: 'parking_1' },
      });
    });

    it('logs nothing', async () => {
      await respondTo(async () => ({ status: 204 }));

      expect(logged).toHaveLength(0);
    });
  });

  describe('when the handler throws an AppError', () => {
    it.each([
      ['VALIDATION', 400, validationFailed([{ field: 'status', message: 'bad' }])],
      ['NOT_FOUND', 404, notFound('parking_9999')],
      ['CONFLICT', 409, conflict('Request is in final state.')],
    ])('maps %s to %i', async (_code, status, error) => {
      const response = await respondTo(throwing(error));

      expect(response.status).toBe(status);
    });

    it('returns the message, which was written for the caller', async () => {
      const response = await respondTo(throwing(notFound('parking_9999')));

      expect(response.jsonBody).toMatchObject({
        error: "No parking request with id 'parking_9999'.",
      });
    });

    it('includes the field-level details when the failure carries them', async () => {
      const details = [
        { field: 'licensePlate', message: 'licensePlate is required.' },
        { field: 'truckType', message: 'truckType must be one of: solo, semi, tanker.' },
      ];

      const response = await respondTo(throwing(validationFailed(details)));

      expect(response.jsonBody).toMatchObject({ details });
    });

    it('omits details entirely when there are none', async () => {
      const response = await respondTo(throwing(notFound('parking_9999')));

      expect(response.jsonBody).not.toHaveProperty('details');
    });

    it('does not log an expected failure as an error', async () => {
      await respondTo(throwing(notFound('parking_9999')));

      expect(logged).toHaveLength(0);
    });

    it('covers every code the AppError type allows', async () => {
      // A new code with no mapping would answer with an undefined status.
      const codes = ['VALIDATION', 'NOT_FOUND', 'CONFLICT'] as const;

      for (const code of codes) {
        const response = await respondTo(throwing(new AppError(code, 'x')));

        expect(typeof response.status).toBe('number');
      }
    });
  });

  describe('when the handler throws something unexpected', () => {
    const leaky = new TypeError(
      "Cannot read properties of undefined at C:/Users/okahk/secret/config.ts:42",
    );

    it('answers 500', async () => {
      expect((await respondTo(throwing(leaky))).status).toBe(500);
    });

    it('says nothing about what actually went wrong', async () => {
      const response = await respondTo(throwing(leaky));

      expect(response.jsonBody).toEqual({ error: 'Internal server error.' });
    });

    it('leaks no file path or internal detail into the response', async () => {
      const response = await respondTo(throwing(leaky));
      const serialised = JSON.stringify(response);

      expect(serialised).not.toContain('secret');
      expect(serialised).not.toContain('config.ts');
      expect(serialised).not.toContain('Cannot read properties');
    });

    it('logs it server-side so the failure is still diagnosable', async () => {
      await respondTo(throwing(leaky));

      expect(logged).toHaveLength(1);
      expect(logged[0]).toContain(leaky);
    });

    it.each([
      ['a plain string', 'something broke'],
      ['null', null],
      ['a bare object', { message: 'not an Error' }],
    ])('treats %s as unexpected rather than crashing', async (_label, thrown) => {
      const response = await respondTo(throwing(thrown));

      expect(response.status).toBe(500);
    });
  });
});
