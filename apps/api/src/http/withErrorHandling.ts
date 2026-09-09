/** Turns thrown failures into HTTP responses.*/

import type {
  HttpHandler,
  HttpRequest,
  HttpResponse,
  HttpResponseInit,
  InvocationContext,
} from '@azure/functions';

import { AppError, type AppErrorCode } from '../errors/appError.js';

const STATUS_BY_CODE: Readonly<Record<AppErrorCode, number>> = {
  VALIDATION: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
};

/**
 * Shape of every error response the API produces.
 * `details` is present only when the failure names specific fields.
 */
function errorBody(error: AppError): Record<string, unknown> {
  return {
    error: error.message,
    ...(error.details && error.details.length > 0 ? { details: error.details } : {}),
  };
}

/** Wraps a handler so failures never escape as raw exceptions.*/
export function withErrorHandling(handler: HttpHandler): HttpHandler {
  return async (
    request: HttpRequest,
    context: InvocationContext,
  ): Promise<HttpResponseInit | HttpResponse> => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof AppError) {
        return {
          status: STATUS_BY_CODE[error.code],
          jsonBody: errorBody(error),
        };
      }

      context.error('Unhandled error while processing request', error);

      return {
        status: 500,
        jsonBody: { error: 'Internal server error.' },
      };
    }
  };
}
