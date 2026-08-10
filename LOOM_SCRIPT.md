# Loom walkthrough script — 13 minutes

The brief asks for 12–15 minutes covering four things: a code walkthrough,
architecture and design choices, how AI tools were used, and challenges faced.
This is the running order with timings and the actual sentences worth saying.

**Before you hit record**

- `npm run seed && npm run dev` — leave it running.
- Tabs open: the app at `localhost:5173`, the API health probe, and the editor.
- Editor tabs pre-opened in this order so you never search on camera:
  `orderStatus.js`, `order.service.js`, `pricing.service.js`, `schemas.js`,
  `api.js`, `cartReducer.js`, `useOrderTracking.js`, `orders.status.test.js`.
- One terminal with `npm test` already run, output on screen.
- Place one order before recording so you have a live order mid-flight to show.

---

## 0:00 – 0:45 · What this is

> "This is Forkline — the order management feature for a food delivery app.
> Browse a menu, build a cart, check out with delivery details, then watch the
> order move from Order Received through Preparing and Out for Delivery to
> Delivered, with the status pushed over a socket. React and Vite on the front,
> Node with Express and Mongoose on the back, MongoDB underneath, 224 tests
> across both. I'll demo it, walk the code, cover the design decisions, then
> talk honestly about AI and about the two bugs that cost me real time."

---

## 0:45 – 3:15 · Demo (do this before any code)

Menu page:

> "Every dish has the four fields the brief asks for — name, description, price,
> image. Search is debounced and cancellable, so typing fast doesn't leave a slow
> earlier response to overwrite a fast later one. Category chips, a veg filter,
> and this one is sold out — the button is disabled, not hidden, because a
> customer should be able to see the dish exists."

Add two dishes, adjust with the stepper:

> "The Add button becomes a stepper once it's in the cart. Watch the badge."

Refresh the page:

> "Cart survives the refresh — it's persisted to localStorage, and hydration
> treats the stored value as untrusted because it's hand-editable."

Cart page → checkout:

> "Name, phone, address; city and instructions optional. Submit it empty first —"
> (submit empty) "— every field flags at once and focus jumps to the first
> problem. Now watch the timing: I'll type a bad phone number and it stays quiet
> while I'm typing, flags on blur, and clears the instant it becomes valid.
> Reward early, punish late."

Place the order:

> "Straight to tracking. Reference, timeline, progress bar, ETA, receipt. Note
> the badge says Live — the socket is connected. Now I'll stop the API server."

Kill the API:

> "Reconnecting. It doesn't lie about being live. And behind the scenes it's now
> polling every five seconds — polling only runs while the socket is down."

Restart the API:

> "Back to Live, and note the order didn't lose its place. On boot the server
> reads the status history, works out how much of each delay already elapsed, and
> re-arms the remainder. A deploy mid-order doesn't strand someone at Preparing."

Wait for one transition to land live:

> "There it is — pushed from the server, not a client-side timer."

---

## 3:15 – 4:00 · Architecture in one breath

Draw or narrate the layers:

> "Back end is route → Zod validation → controller → service → model. The
> controllers are deliberately boring: parse, delegate, respond. Everything
> interesting lives in services that know nothing about req and res, which is why
> pricing and the transition rules are testable as plain functions with no HTTP
> anywhere. Front end is three kinds of state in three homes: cart in a reducer
> behind Context, server data in fetch hooks, form state local to the component.
> No Redux — the cart is one array with five operations."

---

## 4:00 – 8:00 · Code walkthrough (the four decisions worth defending)

### 1. `orderStatus.js` — one source of truth (4:00)

> "This transition table is the whole lifecycle. The API derives from it, the
> simulation derives from it, and the UI's decision to show a Cancel button
> derives from it. Adding a Refunded status means editing one object, not hunting
> for conditionals."

### 2. `pricing.service.js` — money is never a float (4:45)

> "Every amount is an integer in minor units — paise. Add five percent tax to
> 329 rupees in floating point and you eventually ship a rounding bug that a
> customer reports. Integers make it arithmetic. Formatting to a rupee symbol
> happens once, at the edge, for display only. The free-delivery threshold is
> tested exactly at the boundary and one paise either side."

### 3. `order.service.js` — CAS and the snapshot (5:30)

Show `createOrder`:

> "The client sends ids and quantities. Nothing else. The server looks up every
> dish, rejects the whole order if any line is unavailable — all or nothing, and
> the response names which ones — and computes the money itself. There's a test
> that posts a price of one paise and asserts the customer is still charged the
> catalogue price. That's the difference between an API and an honour system.
>
> And the line items snapshot the name and unit price. If the kitchen raises the
> price of Paneer Tikka tomorrow, yesterday's receipt still shows what the
> customer agreed to pay. Joining live to the menu would have been less code and
> quietly wrong."

Show the transition:

> "Here's the one I'd call out in a code review. The simulation fires on a timer
> while a human might PATCH the same order. Read-then-write lets both succeed —
> two history entries for one move. So the write is compare-and-swap: update only
> where the status still equals what I read. If the guard misses you get a 409.
> The simulation additionally passes an expected status, so a timer that wakes up
> after a human already moved the order is a no-op rather than an error — a race
> you expect shouldn't page anybody."

### 4. `useOrderTracking.js` — honest realtime (6:45)

> "Socket first, five-second poll only while it's disconnected, and it stops
> entirely on a terminal status. The badge reflects the actual connection state.
> A UI that claims to be live while silently stale is worse than one that admits
> it's polling — and there's a test asserting the badge does not say Live when the
> socket never connects."

### Quick hits (7:20)

- `schemas.js` — "Zod is the only definition of a valid request. The middleware
  replaces `req.body` with the parsed result, so a controller can't accidentally
  read an unvalidated field."
- `api.js` — "One network boundary. It unwraps the envelope and turns
  `delivery.phone` into a `phone` field error, so server validation drops
  straight into form state."
- Security: "helmet, a CORS allowlist rather than a star, rate limiting with a
  tighter bucket on order writes, a 100 kb body cap, regex metacharacters escaped
  in search so `.*` is a search term and not a table scan, and generic 500s in
  production with detail in the logs."

---

## 8:00 – 10:00 · Tests

Show `npm test` output — 224 passing.

> "118 back end, 106 front end, but the shape matters more than the number."

Show `testDb.js`:

> "API tests run against a real MongoDB via mongodb-memory-server. Real indexes,
> real unique constraints, real casting. A mocked repository would happily accept
> a duplicate reference that Mongo rejects — the test passes and production 500s.
> And `createApp` is exported without `listen`, so Supertest drives the actual
> middleware stack including the error handler."

Show the concurrency test in `orders.status.test.js`:

> "Two simultaneous identical transitions: exactly one 200, one 409, one new
> history entry."

Then the client integration test:

> "This stubs only fetch and runs the real router, real context, real components.
> It catches the wiring mistakes unit tests structurally cannot see. This one
> asserts the outgoing payload contains no price field at all, and this one
> asserts a failed order leaves the cart intact — losing someone's basket after a
> 500 is the kind of bug that loses customers.
>
> My rule was that every test traces to a sentence in the brief or to a bug I
> could describe out loud. No tests that assert implementation detail."

---

## 10:00 – 11:45 · AI usage (be specific, not general)

> "AI wrote most of the characters in this repo — Claude, in the terminal, with
> access to the files and the test suite. It did not make the decisions. The
> state machine, compare-and-swap, integer money, the snapshot, the polling
> fallback, the test strategy — those were mine, and I reviewed every file.
>
> Where it was genuinely valuable: I asked it to list every way POST /orders can
> fail and got duplicate lines, zero quantity, malformed ObjectId, sold-out dish,
> oversized body, client-supplied price. Having that as a checklist up front means
> those cases were designed for instead of patched in later. And once I'd named a
> test case, writing the Promise.all and Supertest scaffolding is mechanical — it
> does that faster than I type and without slips.
>
> Where I overruled it, and this is the part worth hearing: its first pricing
> service used float arithmetic on rupees. Its first order schema accepted a
> price per line 'so the server doesn't have to look up every item' — a hole you
> could drive a truck through. It suggested joining orders to the live menu, which
> would have silently rewritten history. Left alone it mocks Mongoose, which
> produces tests that assert the code calls the functions the code calls. And it
> suggested Redux for one array with five operations.
>
> Every one of those looked completely reasonable. That's the failure mode — not
> nonsense, plausibility. If you can't review the output you can't ship it."

---

## 11:45 – 12:45 · Challenges

> "Two worth your time.
>
> First, a real product bug the tests caught. A generated case used the everyday
> US format, `(555) 010-1234`. It returned 422. My phone regex required a digit
> immediately after the optional plus, so a leading parenthesis was rejected. AI
> didn't diagnose that — but its instinct to generate format variations rather
> than one happy-path string is what surfaced it.
>
> Second, the harder one, and AI was no help at all. Two suites failed with
> 'can't call openUri on an active connection', and the full run took 221 seconds.
> Asked to fix it, AI guessed: no-threads, then pool equals forks, then a longer
> timeout. Three plausible fixes aimed at a symptom.
>
> I reasoned it out instead. Vitest resets the module registry per test file, but
> mongoose is externalised — so there's exactly one mongoose instance across the
> whole process while my module-level handle to the memory server resets to
> undefined. File two then tries to start a second server against a live
> connection. The fix was to park the handle on a globalThis symbol and guard on
> mongoose's readyState. 221 seconds to 8.5, because the memory server now boots
> once per process instead of once per file.
>
> That's the honest boundary of these tools. Excellent at 'write the thing I
> described'. Poor at 'reason about why this system behaves strangely' — it
> pattern-matches to fixes it has seen rather than building a model of your
> process."

---

## 12:45 – 13:00 · Trade-offs and close

> "Three things I'd change with more time. No auth — orders are addressed by an
> unguessable ObjectId, which is obscurity, not security; a real system needs
> sessions and a staff role on the status endpoint. The simulation uses in-process
> timers, so it won't survive horizontal scaling — that wants a job queue, and the
> swap is localised to one file. And I'd add idempotency keys on order creation so
> a double-tap on a flaky connection can't create two orders.
>
> README has the setup, APPROACH covers the design decisions and trade-offs in
> full, AI_USAGE has the detail on the tooling. Thanks for watching."

---

## Delivery notes

- **Demo before code.** They need to know what it does before they care how.
- **Don't read files aloud.** Say the decision, point at the code that implements
  it, move on. Scrolling silently through a file is dead air.
- **Name the trade-off with the choice.** "I did X, which costs me Y" reads as
  senior; "I did X" reads as a default.
- **Don't apologise for scope.** No auth is a stated decision with a reason, not
  a gap.
- If you overrun, cut the quick-hits at 7:20 and shorten the demo — never cut the
  challenges section, it's the most differentiating two minutes in the video.
