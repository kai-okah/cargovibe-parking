import type { ValidationError } from '@cargovibe/shared';

import { API_BASE_URL } from './config';

/**
 * A failure the UI can show to a person.
 *
 * The API answers failures with `{ error, details }`, so the message here is
 * already written for a reader. `status` is kept so a screen can react to the
 * kind of failure - 404 means the request is gone, 409 means the list is out
 * of date - and `details` carries the field-level problems.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: readonly ValidationError[];

  constructor(status: number, message: string, details?: readonly ValidationError[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }

  /** True when the API was never reached at all, rather than refusing. */
  get isNetworkFailure(): boolean {
    return this.status === 0;
  }
}

interface ApiErrorBody {
  error?: string;
  details?: ValidationError[];
}

async function readErrorBody(response: Response): Promise<ApiErrorBody> {
  try {
    return (await response.json()) as ApiErrorBody;
  } catch {
    // A proxy or crash can answer with something that is not our JSON shape.
    return {};
  }
}

async function send<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    // fetch only rejects when the request never completed: the API is not
    // running, or the phone cannot see this machine. Both look the same to us,
    // and both are worth saying plainly rather than showing a TypeError.
    throw new ApiError(
      0,
      `Could not reach the API at ${API_BASE_URL}. Is it running?`,
    );
  }

  if (!response.ok) {
    const body = await readErrorBody(response);

    throw new ApiError(
      response.status,
      body.error ?? `Request failed with status ${response.status}.`,
      body.details,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const apiClient = {
  get: <T>(path: string) => send<T>(path),
  post: <T>(path: string, body: unknown) =>
    send<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    send<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => send<T>(path, { method: 'DELETE' }),
};
