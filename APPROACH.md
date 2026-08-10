# Approach & design decisions

How this was built, why it is shaped the way it is, and what I traded away.

---

## 1. Reading the brief before writing code

The brief asks for a food-delivery **order management** feature: menu display,
order placement, order status with real-time updates, a REST API, a database, and
TDD covering endpoints, CRUD, validation and status updates.

Two lines shaped the whole design:

> *"Real-time updates (this may be simulated in the back-end)."*

The kitchen is not real, so **the server must own the passage of time**. If the
browser advanced the status on a timer, two tabs would disagree and a refresh
would reset progress. So there is a real state machine in MongoDB and the server
drives it; the client only ever renders what it is told.

> *"Tests for API endpoints and key UI components."*

That means tests that fail when a **requirement** breaks, not tests that assert
implementation detail. My rule throughout: every test should be traceable to a
sentence in the brief or to a bug I could describe out loud.

I turned the brief into a short checklist and worked it top to bottom:
menu → cart → checkout → status → realtime → hardening → docs.

---

## 2. Sequencing the work

Six phases, each one leaving the repo in a working state:

1. **Scaffold + foundations** — workspaces, env parsing, error/response
   envelope, money helpers, the status constants.
2. **API layer** — models → validation → services → controllers → routes.
3. **Back-end tests** — 118 of them, against a real in-memory MongoDB.
4. **Front-end** — API client → cart reducer → hooks → components → pages.
5. **Front-end tests** — 106, from pure reducer up to a full stubbed journey.
6. **Docs, deployment configs, packaging.**

Ordering by *dependency* rather than by layer meant I was never blocked. The
pricing service was pure and tested before any HTTP existed; the cart reducer was
pure and tested before any component rendered it.

**npm workspaces** for the monorepo: one `npm install`, one `npm test`, no
symlink juggling or extra tooling. The API and web app deploy separately anyway,
so nothing is coupled by living in one repo.

---

## 3. Back-end architecture

```
route → validate(Zod) → controller → service → model
```

Controllers are deliberately dull — parse, delegate, respond. All the interesting
logic lives in services, which know nothing about `req`/`res`. That is what makes
`calculatePricing` and the transition rules testable as plain functions.

### Money is never a float

Every amount is an **integer in minor units** (paise). `329.00 + 0.05 * 329.00`
in floating point is a rounding bug waiting to be reported by a customer; integers
make it arithmetic. Formatting to `₹329` happens once, at the edge, for display.

### The client never sends prices

`POST /api/orders` accepts `{ menuItemId, quantity }` and nothing else. The
server looks up each dish, refuses to proceed if any are missing or unavailable,
and computes the money itself. This isn't defensive coding — it's the difference
between an API and an honour system. There is a test that posts a `priceMinor` of
1 and asserts the customer is still charged the catalogue price.

### The receipt is frozen at purchase time

Order lines **snapshot** the name and unit price. If the kitchen raises the price
of Paneer Tikka tomorrow, yesterday's order still shows what the customer agreed
to pay. Joining live to `MenuItem` would have been less code and quietly wrong;
a test changes a price after ordering and asserts the order is unchanged.

### One state machine, one source of truth

```js
ORDER_RECEIVED    → PREPARING, CANCELLED
PREPARING         → OUT_FOR_DELIVERY, CANCELLED
OUT_FOR_DELIVERY  → DELIVERED
DELIVERED         → (terminal)
CANCELLED         → (terminal)
```

Everything — the API, the simulation, the cancel endpoint, the UI's decision to
show a Cancel button — derives from this table. Adding a `REFUNDED` status means
editing one object.

**The concurrency problem.** The simulation fires on a timer while a human might
`PATCH` the same order. Read-then-write would let both succeed: two history
entries, one transition. So writes are **compare-and-swap**:

```js
Order.findOneAndUpdate(
  { _id: id, status: current.status },   // only if nothing moved underneath us
  { $set: { status: next }, $push: { statusHistory: entry } },
  { new: true }
);
```

If the guard misses, the caller gets a 409. Two tests fire simultaneous identical
transitions and assert exactly one 200, one 409, and one new history entry.

The simulation additionally passes an `expectedStatus`, so a timer that wakes up
after a human already moved the order becomes a **no-op instead of an error** —
a race that is expected shouldn't page anyone.

### Simulating the kitchen honestly

`setTimeout` chains per order, `.unref()`d so they never hold the process open.
On boot, `resumeActiveOrders()` reads `statusHistory`, works out how much of each
delay has already elapsed, and re-arms the remainder — a deploy mid-order doesn't
strand it at "Preparing" forever. Timers are staggered by at least a second so a
restart with fifty live orders doesn't stampede.

This is the honest limitation: in-process timers don't survive horizontal
scaling. A production system would use a job queue (BullMQ, Agenda) or a change
stream. For a single-instance demo, a queue would be infrastructure for its own
sake — and the swap is localised to one service file.

### Validation lives in exactly one place

Zod schemas are the only definition of what a valid request looks like: bodies,
queries and route params. The middleware **replaces** `req.body` with the parsed
result, so controllers receive coerced, trimmed, stripped data and cannot
accidentally read an unvalidated field. `details[]` on a 422 carries
`{ path, message }` per field, which the checkout form maps straight onto inputs.

### Errors

One `ApiError` class with static factories, one error middleware that normalises
Mongoose `ValidationError`/`CastError`, duplicate-key `11000` and body-parser
failures into the same envelope. Operational errors carry their message through;
anything unexpected becomes a generic 500 in production, with the detail in the
logs rather than in the response.

---

## 4. Front-end architecture

### State: three kinds, three homes

| Kind | Where | Why |
| --- | --- | --- |
| Cart | Context + reducer, persisted to `localStorage` | Cross-route, client-owned, survives refresh |
| Server data | `useMenu` / `useOrderTracking` | Fetch-owned, cancellable, has loading/error states |
| Form + UI | `useState` in the component | Nobody else's business |

No Redux. The cart is one array with five operations; a reducer plus Context is
the right size, and the reducer being **pure** means its rules are tested as data
in / data out with no rendering at all.

Persistence is wrapped in try/catch and degrades to in-memory — Safari private
mode throws on `localStorage.setItem`, and a thrown quota error should never
white-screen a checkout. Hydration treats stored data as **untrusted**: it is
hand-editable, or left over from an older release, so every line is
shape-checked and every quantity clamped before it enters state.

### One network boundary

Every request goes through `lib/api.js`. It builds the URL, unwraps the envelope,
and turns failures into an `ApiRequestError` carrying `status`, `code` and a
`fieldErrors` map. That map is where `"delivery.phone"` becomes `"phone"`, so
server validation drops directly into form state with no per-call translation.
Transport failures become a friendly "cannot reach the server" rather than
"Failed to fetch".

Menu requests use **AbortController**: type "pan" quickly and the in-flight
request for "pa" is cancelled, so a slow earlier response can't overwrite a fast
later one. Search is debounced 300 ms — one request per pause, not per keystroke.

### Realtime, without lying to the user

The tracking page subscribes to a socket room for its order. But sockets fail:
proxies, sleeping laptops, flaky hotel wifi. So:

- a **5 s poll runs only while the socket is disconnected**, and stops on a
  terminal status;
- the badge says **Live** only when the socket is genuinely connected, and
  **Reconnecting** otherwise.

A UI that claims to be live while silently stale is worse than one that admits
it's polling. There's a test asserting the badge does *not* say "Live" when the
socket never connects.

### Validation twice, authority once

The browser mirrors the server's rules so a customer gets feedback in
milliseconds instead of a round trip. The mirror is explicitly commented as a
**UX affordance, not a security boundary** — the server re-validates everything,
and its errors take precedence over local ones when both exist.

Timing follows "reward early, punish late": a field goes red only after the user
has left it, but once red it re-validates on every keystroke so the error clears
the instant the input becomes valid. Submitting an invalid form moves focus to
the first problem, so a keyboard user isn't stranded at the bottom of the page.

### Accessibility as part of "done"

The timeline is an `aria-live="polite"` list, so a status push is announced
without hijacking focus. Errors use `aria-invalid` + `aria-describedby`.
Icon-only steppers have real labels ("increase quantity of Paneer Tikka"). The
progress bar is a `role="progressbar"` with `aria-valuenow`. Focus rings are
never removed, there's a skip link, and animations respect
`prefers-reduced-motion`. Three of these are asserted in tests, because
accessibility that isn't tested regresses on the next refactor.

---

## 5. Testing strategy

**118 back-end + 106 front-end = 224.** The shape matters more than the number.

### A real database, not a mocked repository

API tests run against `mongodb-memory-server`: real indexes, real unique
constraints, real casting. A mocked repository would happily accept a duplicate
`reference` that MongoDB would reject — the test would pass and production would
500. `createApp()` is exported without `listen()`, so Supertest drives the actual
middleware stack, error handler included.

### What I chose to test

Behaviour a stakeholder would recognise, and edge cases I could name:

- the free-delivery threshold **exactly at** the boundary, one paise either side;
- all-or-nothing rejection when a single line is sold out, with the offending
  items named in the response;
- a price change after purchase leaving the receipt untouched;
- simultaneous transitions producing one winner;
- a corrupt `localStorage` cart being sanitised rather than crashing the app;
- a failed order leaving the cart **intact** — losing a basket after a 500 is the
  kind of bug that loses customers.

The client-side integration test stubs only `fetch` and runs the real router,
real context and real components. It catches the wiring mistakes unit tests
structurally cannot see — a page that renders but never navigates, a payload that
picks up a field it shouldn't.

### Two bugs the tests actually caught

1. **A real product bug.** A test asserting the everyday US format
   `(555) 010-1234` returned **422**. The phone regex required a digit
   immediately after the optional `+`, so a leading parenthesis was rejected.
   Found before any user met it, in a code path I would not have thought to
   re-read.
2. **A test-harness bug.** Two suites failed with
   `Can't call openUri() on an active connection`. Vitest resets the module graph
   per file, but `mongoose` is externalised — one instance per process — so my
   module-level server handle reset while the connection persisted. Parking the
   handle on a `globalThis` symbol and guarding on `readyState` fixed it and took
   the suite from **221 s to 8.5 s**, because the memory server is now started
   once instead of per file.

The second one is the more useful story: the failure was in my tooling, not my
product, and the fix made every subsequent run faster.

---

## 6. Trade-offs I made deliberately

| Decision | Why | What it costs |
| --- | --- | --- |
| No auth | Not in the brief; orders are addressed by unguessable ObjectId | Anyone with a link can view an order. Real system needs sessions or a signed token |
| In-process timers for the simulation | Zero infrastructure, resumable across restarts | Won't survive horizontal scaling; needs a job queue |
| Client mirrors server validation | Instant feedback | Two places to change a rule. Mitigated by identical messages and both being tested |
| JavaScript, not TypeScript | Faster to write; Zod already gives runtime guarantees at the boundary | No compile-time safety. Would use TS on a long-lived codebase |
| Plain CSS with custom properties | Full control, no build weight, no utility-class sprawl in JSX | No design-system primitives out of the box |
| `PATCH` status left open | The brief asks for a status-update endpoint | A restaurant dashboard would need staff auth on it |

---

## 7. What I'd do next

1. **Auth** — customer sessions, and a staff role for the status endpoint.
2. **Job queue** for progression, so it scales past one instance.
3. **Idempotency keys** on `POST /orders`, so a double-tap on a flaky connection
   can't create two orders.
4. **Restaurant dashboard** — the write side of the state machine already exists.
5. **Payments** — the pricing service is already the single place totals are
   computed.
6. **Optimistic UI** on cancellation, with rollback on failure.

---

## 8. Where things live

Understanding the codebase in ten minutes, in this order:

| Read this | To understand |
| --- | --- |
| `server/src/constants/orderStatus.js` | The lifecycle everything derives from |
| `server/src/services/order.service.js` | Order creation and the CAS transition |
| `server/src/services/pricing.service.js` | All money arithmetic, pure |
| `server/src/validation/schemas.js` | Every rule about valid input |
| `client/src/lib/api.js` | The single network boundary |
| `client/src/context/cartReducer.js` | All cart rules, pure |
| `client/src/hooks/useOrderTracking.js` | Socket + polling fallback |
