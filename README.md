# Forkline — Order Management for a Food Delivery App

A complete order-management feature: browse a menu, build a cart, check out with
delivery details, and watch the order move through **Order Received → Preparing →
Out for Delivery → Delivered** in real time.

Built for the RaftLabs Sr Full Stack Developer assessment.

| Layer | Stack |
| --- | --- |
| Front-end | React 18 + Vite, React Router 6, Context + reducer, Socket.IO client |
| Back-end | Node 20 + Express 4, Mongoose 8, Socket.IO, Zod |
| Database | MongoDB 7 |
| Tests | Vitest + Supertest + `mongodb-memory-server` (API) · Vitest + React Testing Library (UI) |

**224 tests pass** — 118 back-end, 106 front-end.

---

## Quick start

**Prerequisites:** Node ≥ 20, and MongoDB running locally (or a MongoDB Atlas URI).

```bash
npm install
```

Start MongoDB with Docker if you don't have it locally:

```bash
docker compose up -d
```

Create the env files (both have working defaults, so no editing is required for local dev):

```bash
cp server/.env.example server/.env && cp client/.env.example client/.env
```

Load the menu, then run both apps:

```bash
npm run seed
```

```bash
npm run dev
```

- Web app → <http://localhost:5173>
- API → <http://localhost:4000/api>
- Health probe → <http://localhost:4000/api/health>

Place an order and stay on the tracking page: the kitchen simulation advances the
status every 8–15 seconds and each change is pushed over the socket.

### Watching the database

To see the order move in MongoDB while the UI updates beside it:

```bash
npm run watch:orders
```

```bash
npm run watch:orders FD-LNEYM4
```

Without a reference it lists the 10 most recent orders; with one it prints that
order in full, including the `statusHistory` audit trail the timeline renders. It
polls once a second and redraws only on a real change. (Change streams would be
the natural tool, but they need a replica set and the compose Mongo is a
standalone.)

### All scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API + web app together, colour-tagged output |
| `npm run dev:server` / `npm run dev:client` | One side only |
| `npm run seed` | Upsert the 18 demo dishes (idempotent; `-- --fresh` wipes first) |
| `npm run watch:orders` | Live-print orders from the database as they change |
| `npm test` | Both suites |
| `npm run test:server` / `npm run test:client` | One suite |
| `npm run test:coverage` | Coverage for both |
| `npm run build` | Production build of the client |
| `npm start` | Run the API in production mode |

---

## What it does

**Menu** — dishes with name, description, price and image, plus search, category
chips and a vegetarian filter. Sold-out dishes are visibly unorderable.

**Cart** — add from the menu, adjust quantities inline, persisted to
`localStorage` so a refresh mid-order doesn't lose the basket.

**Checkout** — name, phone and address (city, postal code and delivery
instructions optional). Validated in the browser for instant feedback and again
on the server, which is the only authority.

**Tracking** — a live timeline, progress bar and ETA. Updates arrive by socket;
if the socket is down the page polls every 5 s and *says so* rather than
pretending to be live. Orders can be cancelled until the food leaves the kitchen.

---

## API

Base URL `/api`. Every response uses one envelope:

```jsonc
// success
{ "success": true, "data": { … }, "meta": { … } }

// failure
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [ … ] } }
```

### Menu

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/menu` | `?category=&search=&vegetarian=&limit=&page=` |
| `GET` | `/api/menu/categories` | Distinct categories with counts |
| `GET` | `/api/menu/:id` | Single dish |

### Orders

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/api/orders` | Place an order |
| `GET` | `/api/orders` | Paginated, filterable by status |
| `GET` | `/api/orders/statuses` | Status catalogue + legal transitions |
| `GET` | `/api/orders/:id` | One order |
| `GET` | `/api/orders/reference/:reference` | Look up by `FD-XXXXXX` |
| `PATCH` | `/api/orders/:id` | Edit items/address — only while `ORDER_RECEIVED` |
| `PATCH` | `/api/orders/:id/status` | Move along the state machine |
| `POST` | `/api/orders/:id/cancel` | Cancel — only before `OUT_FOR_DELIVERY` |

### Placing an order

The client sends **ids and quantities only**. It never sends prices — the server
looks up every dish, rejects anything missing or unavailable, and computes the
money itself.

```bash
curl -X POST http://localhost:4000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{
    "items": [{ "menuItemId": "<id from /api/menu>", "quantity": 2 }],
    "delivery": {
      "name": "Aarav Sharma",
      "phone": "+91 98765 43210",
      "address": "12 Bandra Hill Road, Mumbai"
    }
  }'
```

```jsonc
{
  "success": true,
  "data": {
    "id": "65f…",
    "reference": "FD-7Q2K4M",
    "status": "ORDER_RECEIVED",
    "items": [{ "name": "Paneer Tikka", "unitPriceMinor": 32900, "quantity": 2, "lineTotalMinor": 65800 }],
    "pricing": { "subtotalMinor": 65800, "deliveryFeeMinor": 0, "taxMinor": 3290, "totalMinor": 69090, "currency": "INR" },
    "statusHistory": [{ "status": "ORDER_RECEIVED", "at": "…", "source": "system" }],
    "estimatedDeliveryAt": "…"
  }
}
```

### Error codes

| HTTP | Code | Meaning |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Malformed JSON or body too large |
| 404 | `NOT_FOUND` | No such order or dish |
| 409 | `INVALID_STATUS_TRANSITION` | Illegal move, or someone else moved it first |
| 409 | `ORDER_NOT_EDITABLE` | The kitchen already started |
| 422 | `VALIDATION_ERROR` | Field errors in `details[]` (`{ path, message }`) |
| 422 | `ITEMS_UNAVAILABLE` | A dish is sold out — lists which ones |
| 429 | `RATE_LIMITED` | Too many requests |

---

## Real-time

Socket.IO, with **one room per order** so a client only receives its own events.

```js
socket.emit('order:subscribe', orderId);
socket.on('order:status', (order) => { /* full order document */ });
```

| Event | Direction | Payload |
| --- | --- | --- |
| `order:subscribe` / `order:unsubscribe` | client → server | `orderId` |
| `order:status` | server → client | Full order after a status change |
| `order:updated` | server → client | Full order after an edit |

The kitchen simulation (`ORDER_SIMULATION_ENABLED=true`) schedules the next
transition with `setTimeout` and re-arms surviving timers on boot, so a server
restart doesn't strand in-flight orders.

---

## Order lifecycle

```
ORDER_RECEIVED ──▶ PREPARING ──▶ OUT_FOR_DELIVERY ──▶ DELIVERED
      │                 │
      └───────▶ CANCELLED ◀──────┘
```

The transition table in `server/src/constants/orderStatus.js` is the single
source of truth. Writes are compare-and-swap
(`findOneAndUpdate({ _id, status: expected })`), so if the simulation and a
manual `PATCH` fire at the same instant exactly one wins and the other gets a
409 — never two history entries for one move.

---

## Configuration

Both files ship with working defaults; see `server/.env.example` and
`client/.env.example` for the annotated list.

Server highlights: `MONGO_URI`, `CLIENT_ORIGINS` (CORS allowlist),
`DELIVERY_FEE_MINOR`, `FREE_DELIVERY_THRESHOLD_MINOR`, `TAX_RATE`,
`ORDER_SIMULATION_ENABLED` and the three step delays, rate-limit settings,
`TRUST_PROXY`.

Client: `VITE_API_URL` (leave blank locally — Vite proxies `/api` and
`/socket.io` to port 4000, so there is no CORS in development).

Env is parsed through Zod at boot: a bad value fails immediately with a readable
message instead of surfacing as a strange runtime error later.

---

## Testing

```bash
npm test
```

The API tests run against a real MongoDB via `mongodb-memory-server` — real
indexes, real unique-constraint behaviour, real Mongoose casting. No repository
mocks, so the tests fail when the database would fail.

| Suite | Tests | Covers |
| --- | --- | --- |
| `pricing.test.js` | 14 | Fees, tax, the free-delivery boundary, rounding |
| `orderStatus.test.js` | 19 | Every legal and illegal transition |
| `menu.routes.test.js` | 19 | Filtering, search, pagination, 404/422 |
| `orders.create.test.js` | 29 | CRUD, validation, sold-out handling, price snapshots |
| `orders.read.test.js` | 21 | Fetch by id/reference, listing, pagination |
| `orders.status.test.js` | 16 | Transitions, cancellation, concurrency |
| `cartReducer.test.js` | 26 | Merge, clamp, remove-at-zero, corrupt storage |
| `validation.test.js` | 31 | Field rules, payload shaping, totals |
| `MenuItemCard.test.jsx` | 9 | Rendering, add/stepper swap, sold out, image failure |
| `CheckoutForm.test.jsx` | 11 | Validation timing, focus management, a11y, server errors |
| `OrderStatusTimeline.test.jsx` | 8 | Step states, `aria-live`, cancellation |
| `orderFlow.test.jsx` | 21 | Browse → cart → checkout → track, against a stubbed API |

A few worth calling out:

- **A client-sent price is ignored.** Posting `priceMinor: 1` still charges the
  catalogue price.
- **The receipt is immutable.** Change a dish's price after an order exists and
  the order still shows what the customer agreed to pay.
- **Two simultaneous identical transitions** produce exactly one 200, one 409,
  and one new history entry.
- **All-or-nothing availability.** If one line is sold out the whole order is
  rejected, and the response names the offending items.

---

## Security & edge cases

- Zod validation on every body, query and route param; unknown keys stripped.
- Prices, totals and status are server-owned. The client cannot set them.
- `helmet`, a CORS allowlist (not `*`), rate limiting with a tighter bucket on
  order writes, a 100 kb body cap, and `x-powered-by` disabled.
- Regex metacharacters in the search box are escaped, so `.*` is a search term
  rather than a table scan.
- Duplicate line items are rejected at the schema level.
- Unknown errors return a generic 500 in production — stack traces stay in the
  logs.
- `SIGTERM`/`SIGINT` drain the HTTP server and close Mongo, with a 10 s
  force-exit backstop.

---

## Deployment

**API — Render** (`render.yaml` is included; Railway/Fly work the same way):
root directory `server`, build `npm install`, start `npm start`. Set `MONGO_URI`
to an Atlas connection string, `CLIENT_ORIGINS` to the deployed web origin,
`NODE_ENV=production` and `TRUST_PROXY=1`. Health check path `/api/health`.

**Web — Vercel or Netlify** (`client/vercel.json` and `client/netlify.toml` are
included): root directory `client`, build `npm run build`, output `dist`. Set
`VITE_API_URL=https://<your-api-host>`. Both configs rewrite unknown paths to
`index.html` so `/orders/:id` survives a hard refresh, and cache hashed assets
immutably.

Seed the production menu once with `MONGO_URI=<atlas-uri> npm run seed`.

---

## Project layout

```
food-order-management/
├─ server/
│  ├─ src/
│  │  ├─ config/        env (Zod-parsed) + database connection
│  │  ├─ constants/     order status + transition table
│  │  ├─ models/        Mongoose schemas
│  │  ├─ validation/    Zod request schemas
│  │  ├─ middleware/    validate, error handler, rate limiter, asyncHandler
│  │  ├─ services/      business logic (pricing, menu, orders, simulation)
│  │  ├─ controllers/   thin HTTP adapters
│  │  ├─ routes/        route tables
│  │  ├─ realtime/      Socket.IO gateway + event emitters
│  │  ├─ seed/          demo menu data
│  │  ├─ app.js         createApp() — no listen(), so Supertest can drive it
│  │  └─ index.js       bootstrap + graceful shutdown
│  └─ tests/            unit + integration
└─ client/
   ├─ src/
   │  ├─ lib/           api client, formatting, validation, status mirror
   │  ├─ context/       cart reducer + provider
   │  ├─ hooks/         useMenu, useOrderTracking
   │  ├─ components/    layout, menu, cart, checkout, tracking, ui
   │  ├─ pages/         menu, cart, checkout, tracking, 404
   │  └─ styles/        design system
   └─ tests/            unit + component + integration
```

See [APPROACH.md](APPROACH.md) for the design decisions and trade-offs,
[AI_USAGE.md](AI_USAGE.md) for how AI tools were used, and
[LOOM_SCRIPT.md](LOOM_SCRIPT.md) for the walkthrough running order.
