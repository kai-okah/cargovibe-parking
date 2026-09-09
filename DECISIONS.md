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
