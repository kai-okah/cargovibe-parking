# cargovibe parking

Truck parking request management: an Azure Functions API and an Expo app for the
operator who approves, admits and releases the trucks.

Built as a case study. Backend, mobile app and tests are complete; the optional
AI extension is not implemented.

---

## Quick start

Requires **Node 18+** and the **Azure Functions Core Tools v4**
(`npm i -g azure-functions-core-tools@4 --unsafe-perm true`).

```bash
npm install
npm test          # 158 tests, ~1s
```

**Terminal 1 - the API** (http://localhost:7071)

```bash
npm run start:api
```

**Terminal 2 - the app**

```bash
npm run start:mobile
```

Then press `w` for the browser, or scan the QR code with **Expo Go** on a phone.

**Testing on a physical phone** also needs a third terminal:

```bash
npm run start:lan
```

Azure Functions Core Tools binds to `127.0.0.1` only, so a phone gets a refused
connection even with the right address. This forwards LAN traffic to it. It
shares port 7071 without conflicting, so nothing else needs changing.

Tested on Windows 11, Node 24.14.1, Core Tools 4.14.0, Expo SDK 57. Node 24 is
newer than Azure documents support for; it works.

---

## What it does

A parking request moves through a small state machine:

```
pending ─┬─> approved ──> checked_in ──> checked_out
         └─> rejected
```

`rejected` and `checked_out` are final. The API refuses any further change, and
the app does not offer one.

---

## Layout

```
packages/shared/     domain types, the status machine, validation
apps/api/            Azure Functions API
apps/mobile/         Expo app (web + native)
```

`packages/shared` exists because the same rules are needed on both sides. The
API imports it to **enforce** transitions; the app imports the same function to
decide which buttons to **render**. The UI cannot offer an action the API would
reject, and a rule change lands on both sides at once.

---

## Architecture

### Backend

Four layers, each unaware of the one above it:

| Layer | Knows about | Does not know about |
|---|---|---|
| `functions/` | HTTP | any rule |
| `http/withErrorHandling` | status codes | any rule |
| `services/` | the rules | HTTP |
| `repository/` | storage | rules, HTTP |

A handler reads the url and body, calls the service, and shapes a response. The
service applies the rules and reports failure by throwing an `AppError` carrying
a code - `VALIDATION`, `NOT_FOUND` or `CONFLICT` - and no status code, because it
does not know HTTP exists.

`withErrorHandling` wraps every handler at registration, so a missing wrapper is
visible on the route declaration rather than buried in a function body. It is the
only place a failure kind becomes a status code, and it converts anything that is
**not** an `AppError` into a bare 500, logging the real error server-side. An
unexpected error's message is written by the runtime and can carry file paths, so
it never reaches the caller.

The repository is an interface with an in-memory implementation, injected into
the service. Swapping in a database means writing one class; no handler or rule
changes. Its methods are async although a `Map` needs no waiting, so that swap
does not force `await` through every caller later.

### Mobile

```
app/            two screens, file-based routes (expo-router)
src/api/        typed client, one function per endpoint
src/hooks/      loading, error and refresh state
src/components/ reusable pieces
```

State is a hand-written hook rather than a data-fetching library. Two screens and
five endpoints have no overlapping-cache problem, which is what those libraries
exist to solve. React Query is the move once server state is shared widely.

The API host is derived rather than hardcoded: `localhost` is right on web and
wrong on a phone, where it means the phone. The client reads the address that
served the JavaScript bundle, which is by definition the development machine.
`EXPO_PUBLIC_API_URL` overrides it.

---

## API

Base url `http://localhost:7071/api`.

| Method | Route | Success | Notes |
|---|---|---|---|
| `GET` | `/parking-requests` | 200 | |
| `POST` | `/parking-requests` | 201 | `Location` header |
| `GET` | `/parking-requests/{id}` | 200 | |
| `PATCH` | `/parking-requests/{id}/status` | 200 | |
| `DELETE` | `/parking-requests/{id}` | 204 | |

Status is a named sub-resource rather than a field in a generic `PATCH`, because
it is governed by a state machine. A generic `PATCH` would imply any field can be
set freely, and only status is accepted.

### Failures

| Code | When |
|---|---|
| 400 | the body is unusable: missing fields, a bad date, an unknown status, or approving with no `parkingSpotId` |
| 404 | no request with that id |
| 409 | the body is fine but conflicts with the request's current state |
| 500 | a bug; details are logged, never returned |

The 400/409 split is deliberate. The same body that earns a 409 on a `pending`
request succeeds on an `approved` one, which makes it a conflict with state
rather than bad input.

Every failure has one shape, and validation reports **all** bad fields at once:

```json
{
  "error": "The request is not valid.",
  "details": [
    { "field": "licensePlate", "message": "licensePlate is required." },
    { "field": "truckType", "message": "truckType must be one of: solo, semi, tanker." }
  ]
}
```

### Try it

```bash
curl http://localhost:7071/api/parking-requests

curl -X PATCH http://localhost:7071/api/parking-requests/parking_1001/status \
  -H 'Content-Type: application/json' \
  -d '{"status":"approved","parkingSpotId":"A-12"}'

# refused: pending cannot jump straight to checked_in
curl -i -X PATCH http://localhost:7071/api/parking-requests/parking_1002/status \
  -H 'Content-Type: application/json' -d '{"status":"checked_in"}'
```

---

## Tests

```bash
npm test              # everything
npm run test:shared
npm run test:api
npm run typecheck:mobile
```

158 tests over five files. They target the rules and the boundaries, not the
plumbing - nothing tests that assignment works.

- **Status machine** - all 25 status pairs, checked against the rules restated
  independently of the table, so the two cannot drift. Also that finality is
  derived rather than listed, that the graph has no cycles, and that no status
  gets stuck.
- **Validation** - all bad fields reported at once; ISO 8601 shape and timezone
  handling; and a regression block for impossible calendar dates, because
  `Date.parse` silently rolled `2026-02-31` forward to `2026-03-03`.
- **Service** - that a client cannot self-approve by sending a status on create,
  and that each failure gets the right kind.
- **Repository** - that `findAll` returns a copy, and that `update` cannot
  resurrect a deleted request.
- **Error wrapper** - that an unexpected error's message never reaches the caller.

The HTTP handlers are deliberately untested: they only read the url, call the
service and shape a response, so testing them would exercise Azure's plumbing
rather than any decision here. They were verified by hand against a running host.

The suite was checked by mutation - introducing an illegal transition, removing
the calendar check and leaking the error message each made tests fail.

---

## Assumptions and trade-offs

Full reasoning for every decision is in [DECISIONS.md](./DECISIONS.md). The ones
that matter most:

- **Storage is in-memory**, as the brief allows. Restarting the API resets it to
  the twelve seeded requests. It sits behind an interface so replacing it is one
  file.
- **`local.settings.json` is committed**, against the usual convention. It holds
  no secrets here, and the host refuses to start without it - a reviewer would
  hit a cryptic error before seeing any code. The ignore rule goes back the
  moment it holds a connection string.
- **No authentication**, per the brief. Every endpoint is anonymous.
- **`Host.CORS` is `*`** so the Expo web build can reach the API during
  development. A deployed API would list origins.

### Known gaps

- **Spot occupancy is not checked.** Approving requires a `parkingSpotId` but
  does not verify the spot is free, so two requests can be approved onto the same
  spot. The brief only requires that a spot is provided, but a real yard cannot
  double-book. It is bigger than it looks: occupancy is time-bounded (two
  requests may share a spot if their windows do not overlap) and status-dependent
  (`checked_out` and `rejected` release it), and it needs a query by something
  other than id.
- **Read-validate-write is not atomic.** Two operators could both pass validation
  and both write. Harmless with a single-threaded in-memory store; with a real
  database the update should be conditional on the current status so the database
  enforces the transition.
- **`findAll` copies the array but not the objects inside**, so a caller mutating
  a returned request would reach the stored one. Nothing does, and a test pins the
  behaviour so changing it has to be deliberate.
- **Two type assertions** narrow with `as` after validation. Correct today, but a
  type-guard signature would make the compiler prove it instead.

### With more time

Spot occupancy first - it is the gap a real operator would hit on day one. Then
conditional updates for atomicity, a type-guard signature on the validator, and
the optional AI extension.

---

## Use of AI-assisted development tools

Claude Code was used throughout, and the brief permits it.

I directed the work rather than accepting output: the layering, the 400/409
split, the decision to derive finality from the transition table rather than list
it, and the choice of a hand-written hook over a data-fetching library were mine,
and each is recorded in `DECISIONS.md` with its reasoning.

I reviewed every file before committing and pushed back where the first answer
was wrong - an exact version pin that would have broken the workspace link on the
next version bump was changed to a caret range, date error messages were changed
to state the expected format, and the missing spot-occupancy check was found by
reading the validation rather than by testing.

One real bug came out of that review: `Date.parse` accepts `2026-02-31` and
silently rolls it forward three days, so a request would have been stored on a
date the driver never asked for. The regression tests for it are in
`packages/shared/src/validation.test.ts`.

I can explain any line in this repository.
