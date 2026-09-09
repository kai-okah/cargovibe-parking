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
