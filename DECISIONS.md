# Decisions

Running log of choices made during the case study. Feeds the README and the walk-through.

---

## Priority order

1. Backend + data logic
2. Documentation
3. Mobile app
4. AI extension (only if time permits)

Docs are captured continuously here as decisions are made; the README is assembled
after the mobile app so the frontend is not starved of time.

---

## Backend: Azure Functions v4 programming model

Routes registered in TypeScript via `app.http(...)` instead of one `function.json`
config file per endpoint.

- Routes and bindings are type-checked, not untyped JSON.
- No per-endpoint folder/config boilerplate.

Trade-off: v4 requires Node 18+, so it drops support for older runtimes. Not a
constraint here.

---

## Runtime: Node 24 verified, not assumed

Azure Functions documents support for Node 18/20/22. Development machine runs
Node 24.14.1, so a throwaway `/health` endpoint was built and run before any
business logic, to confirm the host starts at all.

Core Tools 4.14.0 / Functions runtime 4.1052 served requests on Node 24 with no
warning. README states the tested version rather than implying Microsoft
supports 24.

---

## Internal workspace deps use a caret range, not an exact pin

`"@cargovibe/shared": "^1.0.0"`, not `"1.0.0"`.

An exact pin stops matching the local workspace the moment `shared` is
version-bumped. npm then tries to fetch a private package from the public
registry and fails with a "not found" error that points nowhere near the cause.

---

## Repository interface is async, though the store is synchronous

Every repository method returns a Promise even though an in-memory array needs
no waiting.

A synchronous interface would leak: swapping in a real database later would
force every caller - service layer, handlers, tests - to change. One keyword now
keeps the swap to a single file.

---

## Known gap: spot occupancy is not checked

Approving a request requires a `parkingSpotId` but does not verify the spot is
free. Two requests can be approved onto the same spot.

The brief requires only that a spot is provided, so this is compliant - but a
real yard cannot double-book a space.

Not implemented because it is bigger than it looks:
- Occupancy is time-bounded. Two requests may share a spot if their windows do
  not overlap, so the check is window overlap, not spot equality.
- Occupancy is status-dependent. Only `approved` and `checked_in` hold a spot;
  `checked_out` and `rejected` release it.
- It needs a query by something other than id (`findActiveBySpot(spot, from,
  until)`), which is the first case the id-keyed Map does not serve.

With more time: add that repository method and reject approval when an
overlapping active request already holds the spot.

---

## Known gap: two type assertions the compiler cannot verify

The service narrows with `as` in two places:

- `input as CreateParkingRequestInput`, after `validateCreateRequest` returns
  no errors.
- `spot as string`, after checking it is a non-empty string.

Both are correct today, but an assertion is a promise the compiler does not
check. If `validateCreateRequest` ever stopped checking a field, the first
assertion would silently lie and an unchecked value would flow through.

With more time: give the validator a type-guard signature
(`input is CreateParkingRequestInput`) so the narrowing is proven rather than
asserted, and the two stay in sync by construction.

---

## Status-change failures split between 400 and 409

Not every rejected status change is the same kind of failure:

- 400 - the body is unusable: an unrecognised status value, or approving with
  no `parkingSpotId`.
- 409 - the body is fine but conflicts with the request's current state: the
  request is already final, or the transition is not reachable from here.

The same body that earns a 409 on a `pending` request succeeds on an
`approved` one, which is what makes it a conflict rather than bad input.

Consequence: the service calls the shared primitives (`isParkingStatus`,
`isFinalStatus`, `canTransition`) directly rather than `validateStatusChange`,
because that helper returns one flat error list and cannot say which failures
are which. `validateStatusChange` stays for the mobile app, which wants a
single yes/no before enabling a button.

---

## local.settings.json is committed, against the usual convention

Azure projects normally gitignore `local.settings.json` because it holds
connection strings and keys. Ours holds none: a runtime declaration, an empty
storage string, and a CORS setting.

Committed anyway because the Functions host refuses to start without it -
`func start` fails with "Worker runtime cannot be 'None'". A reviewer cloning
the repo would hit that error before seeing any of the code. Shipping a
`.example` file instead would trade that for a setup step they might skip.

The ignore rule goes back the moment the file holds a secret. A note in
`.gitignore` says so.

`Host.CORS` is `*` so the Expo web build can call the API from its own port
during development. A deployed API would list allowed origins instead.

---

## Tests target the rules and the boundaries, not the plumbing

158 tests across five files. Nothing tests that assignment works; each test
pins a rule, an invariant, or a boundary the code could plausibly cross.

What is covered and why:

- **Status machine** - all 25 status pairs, checked against the case study's
  rules restated independently of the table. Also that finality is derived
  rather than listed, that the graph has no cycles, and that every status can
  reach a final state so no request gets stuck.
- **Validation** - one bad payload reports every bad field at once; ISO 8601
  shape and timezone handling; and a regression block for impossible calendar
  dates, since `Date.parse` silently rolled 2026-02-31 forward to 2026-03-03.
- **Repository** - that `findAll` returns a copy, that `update` cannot
  resurrect a deleted request, and that instances do not share state. The
  known shallow-copy limitation is pinned by a test named as a limitation, so
  changing it has to be deliberate.
- **Service** - that a client cannot self-approve by sending a status on
  create, and that each failure gets the right kind: bad input versus a
  conflict with current state.
- **Error wrapper** - that an unexpected error's message never reaches the
  caller, and is logged server-side instead.

What is deliberately not covered: the HTTP handlers. They only read the url,
call the service and shape a response, so testing them would exercise Azure's
request plumbing rather than any decision of ours. The endpoints were verified
by hand against a running host instead.

The suite was checked by mutation: introducing an illegal transition, removing
the calendar-date check, and leaking the error message each made tests fail.

---

## Mobile: the shared status machine decides what the UI offers

The detail screen calls `allowedTransitionsFrom(request.status)` - the same
function the API enforces with - and renders one button per result. The screen
cannot offer an action the API would reject, and a rule change lands on both
sides at once.

A request in a final state produces an empty list, so the actions section is
not rendered at all rather than being rendered disabled.

---

## Mobile: hand-written hook instead of a data-fetching library

Two screens and five endpoints have no overlapping-cache problem, which is what
React Query and its relatives exist to solve. `useParkingRequests` is about
forty lines and owns loading, error and refreshing state explicitly.

A failed refresh keeps the list already on screen and shows the error quietly
underneath; a failed first load has nothing to show, so the screen becomes the
error with a retry.

Revisit if server state ends up shared across many screens.

---

## Mobile: the API host is derived, not hardcoded

`localhost` is correct on web, and wrong on a phone, where it means the phone.
Rather than asking the developer to paste a LAN IP, the client reads
`Constants.expoConfig.hostUri` - the address that served the JavaScript bundle,
which is by definition the development machine. `EXPO_PUBLIC_API_URL` overrides
it for a deployed API.

---

## Mobile: Metro needs explicit monorepo configuration

Metro does not follow workspace symlinks by default, so importing
`@cargovibe/shared` fails without `metro.config.js` setting `watchFolders` and
`nodeModulesPaths`.

Relative imports in the mobile app also omit file extensions, unlike the
backend: the API compiles under Node16 resolution, which requires the `.js`
suffix, while Metro resolves extensionless imports and does not map `.js` back
to `.tsx`.

---

## Monorepo: npm workspaces

No Turborepo or Nx. Three packages, no build pipeline worth orchestrating.
One `npm install` at the root links `@cargovibe/shared` into both apps without
publishing.

Revisit if: build times grow or CI needs task caching.

---

## Shared status machine used by both sides

`packages/shared` owns the transition table. The API imports it to *enforce*
transitions; the mobile app imports the same function to decide which buttons
to *render*.

One source of truth - the UI cannot offer an action the API would reject.

---

## Final states are derived, not listed

`isFinalStatus()` returns true when a status has no outgoing transitions, rather
than checking a separate hardcoded list of `rejected` / `checked_out`.

A second list could drift out of sync with the transition table. Deriving it
makes that impossible.
