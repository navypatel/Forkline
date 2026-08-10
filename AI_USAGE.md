# How AI tools were used

The brief asks about this explicitly, so here is a straight account: what AI did,
what it did badly, and where I had to overrule it.

**Primary tool:** Claude (Opus) via Claude Code, in the terminal, with read/write
access to the repo and the ability to run the test suite.

---

## The short version

AI wrote most of the *characters* in this repo. It did not make the decisions
that matter. The state machine, compare-and-swap writes, integer money,
price snapshotting, the socket-plus-polling fallback and the test strategy were
my calls; AI executed them quickly and consistently, and I reviewed every file it
produced. Twice it produced something plausible and wrong, and I caught it
because I was reading rather than accepting.

Rough split by phase:

| Phase | AI's share | What I did |
| --- | --- | --- |
| Architecture & data model | ~10% | Decided the layering, the status machine, money representation |
| Boilerplate (config, middleware, envelope) | ~90% | Reviewed, tightened error semantics |
| Business logic (pricing, orders, simulation) | ~50% | Specified behaviour and edge cases; AI drafted, I corrected |
| Tests | ~70% | Named every case; AI wrote the mechanics |
| CSS / design system | ~85% | Set the palette and spacing scale |
| Debugging | ~40% | Diagnosed both hard bugs myself; AI applied the fixes |
| Docs | ~80% | Outlined, then edited for accuracy |

---

## Where it genuinely helped

**Exhaustive edge cases.** Prompted with *"list every way `POST /api/orders` can
fail"*, it returned duplicate line items, a quantity of zero, a non-existent
`menuItemId`, a malformed ObjectId, an empty items array, a sold-out dish, a body
over the size cap, a client-supplied price, and a whitespace-only name. I would
have found most of those eventually; getting them as a checklist up front meant
they were designed for rather than patched in.

**Test mechanics.** Once I named a case — *"two simultaneous transitions must
produce one 200 and one 409"* — writing the `Promise.all` + Supertest scaffolding
is mechanical. AI does that faster than I type, without slips.

**Consistency across many files.** Eighteen route handlers all wrapped in
`asyncHandler`, all returning the same envelope, all with the same JSDoc shape.
Machines are better at not getting bored than I am.

**Rubber-ducking a design.** I described the CAS-versus-transaction choice and
asked for the argument against my preference. It correctly pointed out that CAS
guards only the status field, so an edit to `items` could still interleave — which
is why `PATCH /orders/:id` is restricted to `ORDER_RECEIVED` and re-reads.

**Data.** Eighteen plausible dishes with descriptions, categories, prep times and
spice levels — invented in seconds, and genuinely tedious to write by hand.

---

## Where I had to overrule it

**It reached for floats.** The first draft of the pricing service had
`Math.round(subtotal * taxRate * 100) / 100` on rupee floats. Correct for small
numbers, wrong eventually. I replaced the representation entirely with integer
minor units and had it rewrite everything downstream.

**It wanted to trust the client.** An early `POST /orders` schema accepted
`priceMinor` per line "so the server doesn't have to look up every item". That is
a hole you could drive a truck through. Removed, and the test that posts
`priceMinor: 1` exists specifically to keep it removed.

**It suggested joining orders to the live menu.** Cleaner-looking, and it would
have silently rewritten historical receipts every time a price changed. I kept
the snapshot.

**It over-mocked.** Left alone it mocks Mongoose. Those tests pass whatever the
database would do — they assert that the code calls the functions the code calls.
I insisted on `mongodb-memory-server` so the tests exercise real indexes and real
casting.

**It wrote comments that restate the code.** `// increment the counter` above
`counter++`. I stripped those and kept only comments that explain *why* — the
regex-escaping, the `.unref()`, the `error`-doesn't-bubble note in the tests.

**It suggested Redux.** For one array with five operations. A reducer plus
Context is the right size.

---

## The two debugging stories

**1. The phone-number bug (AI found it, indirectly).**
A generated test case used the everyday US format `(555) 010-1234`. It returned
422. The regex was `/^[+]?\d[\d\s()-]{5,}$/` — it required a digit immediately
after the optional `+`, so a leading parenthesis failed. Fixed to
`/^[+]?[\d(][\d\s()-]{5,}$/`. AI didn't diagnose it, but its instinct to generate
*format variations* rather than one happy-path string is what surfaced it.

**2. The test-harness bug (AI was no help at all).**
Two suites failed with `Can't call openUri() on an active connection`, and the
full run took 221 seconds. Asked to fix it, AI suggested `--no-threads`, then
`--pool=forks`, then a longer timeout — three plausible-sounding guesses at a
symptom. None addressed the cause.

I reasoned it out instead: Vitest resets the module registry per test file, but
`mongoose` is externalised, so there is exactly *one* mongoose instance across
files while my module-level `mongod` handle resets to `undefined`. File two then
tried to start a second server against a live connection. The fix was to park the
handle on `globalThis[Symbol.for('food-order-management.test.mongod')]` and guard
on `mongoose.connection.readyState`. **221 s → 8.5 s**, because the memory server
now boots once per process instead of once per file.

That is the honest boundary. AI is excellent at "write the thing I described"
and poor at "reason about why this system behaves strangely". It pattern-matches
to fixes it has seen; it does not build a model of *your* process.

---

## How I worked with it

A few habits that made the difference:

1. **Decide first, then delegate.** I never asked "how should I model orders?"
   I said "orders have a snapshotted line item array, an explicit status enum, and
   a status history; write the schema." Vague prompts get generic architecture.

2. **Small, verifiable units.** One service, one test file, one component per
   request. A 900-line dump is unreviewable, and unreviewed AI code is how the
   float-money bug would have shipped.

3. **Tests as the contract.** Because the API tests hit a real database and the
   UI tests query by role and label rather than by class name, a subtly wrong
   generated implementation fails loudly instead of passing quietly.

4. **Read everything.** Every file in this repo was read line by line before it
   was committed. The two overrules above — floats and client-sent prices — were
   both caught by reading, not by a failing test. A test only catches what you
   thought to assert.

5. **Ask for the counter-argument.** "What's wrong with this approach?" produces
   better output than "is this good?", which just produces agreement.

---

## What I'd tell another developer

AI moved this from roughly a three-day build to about a day, and the largest
saving was in tests and boilerplate rather than in the parts that required
thought. It did not make me a better architect; it made me a faster typist with
an excellent memory for API surface.

The failure mode to guard against is *plausibility*. Every wrong thing it
produced here looked completely reasonable — float arithmetic on money, a
client-supplied price, a mocked database. None of it looked like a mistake. If
you are not qualified to review the output, you are not qualified to ship it.
