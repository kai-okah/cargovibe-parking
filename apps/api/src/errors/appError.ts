/** Failures the service can report.*/

import type { ValidationError } from '@cargovibe/shared';

export type AppErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT';

export class AppError extends Error {
  readonly code: AppErrorCode;

  /** Validation reports all bad fields at once so one response can list them.*/
  readonly details?: readonly ValidationError[];

  constructor(
    code: AppErrorCode,
    message: string,
    details?: readonly ValidationError[],
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

/** No request exists with this id. */
export function notFound(id: string): AppError {
  return new AppError('NOT_FOUND', `No parking request with id '${id}'.`);
}

/** The submitted data is malformed or incomplete. */
export function validationFailed(errors: readonly ValidationError[]): AppError {
  return new AppError('VALIDATION', 'The request is not valid.', errors);
}

/** The request is well formed but conflicts*/
export function conflict(
  message: string,
  errors?: readonly ValidationError[],
): AppError {
  return new AppError('CONFLICT', message, errors);
}
