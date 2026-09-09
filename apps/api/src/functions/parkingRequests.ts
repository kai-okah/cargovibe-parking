/**
 * HTTP endpoints for parking requests.
 *
 * Handlers stay thin: read the url and body, call the service, shape the
 * response. No rules and no error handling - failures are thrown by the
 * service and turned into status codes by withErrorHandling.
 */

import { app, type HttpRequest, type HttpResponseInit } from '@azure/functions';

import { validationFailed } from '../errors/appError.js';
import { withErrorHandling } from '../http/withErrorHandling.js';
import { InMemoryParkingRequestRepository } from '../repository/inMemoryParkingRequestRepository.js';
import { createSeedParkingRequests } from '../repository/seedData.js';
import { ParkingRequestService } from '../services/parkingRequestService.js';

/**
 * Created once when this file is loaded at startup, so every request shares
 * the same store. Building them per request would give each endpoint its own
 * data.
 */
const repository = new InMemoryParkingRequestRepository(createSeedParkingRequests());
const service = new ParkingRequestService(repository);

const BASE_ROUTE = 'parking-requests';

/** Route parameters are strings or undefined; an empty id is not usable. */
function requireId(request: HttpRequest): string {
  const id = request.params.id;

  if (!id) {
    throw validationFailed([{ field: 'id', message: 'An id is required.' }]);
  }

  return id;
}

/**
 * Parses the body, treating a malformed one as bad input rather than letting
 * a JSON syntax error surface as a 500.
 */
async function readJsonBody(request: HttpRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw validationFailed([
      { field: 'body', message: 'Request body must be valid JSON.' },
    ]);
  }
}

async function listParkingRequests(): Promise<HttpResponseInit> {
  return { status: 200, jsonBody: await service.listRequests() };
}

async function getParkingRequest(request: HttpRequest): Promise<HttpResponseInit> {
  return { status: 200, jsonBody: await service.getRequest(requireId(request)) };
}

async function createParkingRequest(request: HttpRequest): Promise<HttpResponseInit> {
  const created = await service.createRequest(await readJsonBody(request));

  // 201 with Location, so the client learns the url of what it just made.
  return {
    status: 201,
    headers: { Location: `/api/${BASE_ROUTE}/${created.id}` },
    jsonBody: created,
  };
}

async function updateParkingRequestStatus(request: HttpRequest): Promise<HttpResponseInit> {
  const updated = await service.updateStatus(
    requireId(request),
    await readJsonBody(request),
  );

  return { status: 200, jsonBody: updated };
}

async function deleteParkingRequest(request: HttpRequest): Promise<HttpResponseInit> {
  await service.deleteRequest(requireId(request));

  // 204 carries no body: there is nothing left to describe.
  return { status: 204 };
}

// Every handler is registered through withErrorHandling, so a missing wrapper
// is visible here rather than hidden inside a handler.
app.http('listParkingRequests', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: BASE_ROUTE,
  handler: withErrorHandling(listParkingRequests),
});

app.http('createParkingRequest', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: BASE_ROUTE,
  handler: withErrorHandling(createParkingRequest),
});

app.http('getParkingRequest', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: `${BASE_ROUTE}/{id}`,
  handler: withErrorHandling(getParkingRequest),
});

app.http('updateParkingRequestStatus', {
  methods: ['PATCH'],
  authLevel: 'anonymous',
  route: `${BASE_ROUTE}/{id}/status`,
  handler: withErrorHandling(updateParkingRequestStatus),
});

app.http('deleteParkingRequest', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: `${BASE_ROUTE}/{id}`,
  handler: withErrorHandling(deleteParkingRequest),
});
