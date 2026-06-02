# Canals — Order Management API

A minimal, production-shaped slice of an e-commerce backend: a single `POST /orders`
endpoint plus a small React form that places orders.

When an order comes in the service:

1. geocodes the shipping address,
2. finds a **single** warehouse that stocks **every** requested item, choosing the one
   **closest** to the shipping address,
3. reserves inventory atomically (so concurrent orders can't oversell), and
4. charges an external payment API, compensating (restoring stock) if the charge fails.

## Stack

- **Backend**: TypeScript, Express, Prisma, PostgreSQL
- **Frontend**: React + Vite
- **Geocoding**: a deterministic mock (`MockGeocoder`) standing in for a third-party
  geocoding API. It implements a `Geocoder` interface, so a real provider can be dropped in
  without touching the order flow.
- **Payment**: a mock external API client

## Prerequisites

- Node 20+
- Docker (for PostgreSQL)

## Getting started

```bash
# 1. install dependencies
npm install

# 2. start postgres
docker compose up -d

# 3. set up the database schema + seed data
npm run db:migrate
npm run db:seed

# 4. run the tests
npm test

# 5. run the app (server on :3000, web on :5173)
npm run dev
```

Open http://localhost:5173 to place an order.

## API

### `POST /orders`

```json
{
  "customerId": "cust_vikram",
  "shippingAddress": {
    "line1": "350 Fifth Avenue",
    "city": "New York",
    "postalCode": "10118",
    "country": "USA"
  },
  "items": [{ "productId": "prod_widget", "quantity": 2 }],
  "creditCardNumber": "4242424242424242"
}
```

The seed data uses stable, readable IDs (`cust_vikram`, `cust_bob`, `prod_widget`,
`prod_gadget`, `prod_gizmo`, `prod_doohickey`, and warehouses `wh_nyc`, `wh_chicago`,
`wh_la`), so the examples below work verbatim against a seeded database. Orders created
through the API still receive generated IDs.

Returns `201` with the created order (status `PAID`). Notable error responses:

- `400` — invalid request body
- `404` — unknown customer or product
- `409` — no single warehouse can fulfill all items
- `402` — payment declined (order recorded as `PAYMENT_FAILED`, stock restored)

Use card `4000000000000002` to simulate a declined payment.

#### Try it with curl

With the server running (`npm run dev`) and the database seeded (`npm run db:seed`), paste
this into a terminal:

```bash
curl -s -X POST http://localhost:3000/orders \
  -H 'Content-Type: application/json' \
  -d '{
    "customerId": "cust_vikram",
    "shippingAddress": { "line1": "350 Fifth Avenue", "city": "New York", "postalCode": "10118", "country": "USA" },
    "items": [ { "productId": "prod_widget", "quantity": 2 }, { "productId": "prod_gadget", "quantity": 1 } ],
    "creditCardNumber": "4242424242424242"
  }'
```

This returns a `PAID` order fulfilled from the East Coast (New York) warehouse. Swap the card
for `4000000000000002` to see the `402` declined-payment path.

### `GET /catalog`

Convenience read endpoint returning seeded customers, products, and warehouses so the UI
can populate its form. (Not part of the core spec; CRUD for these entities is out of scope.)

## Seed data

Two customers are seeded: `cust_vikram` (Vikram Sardana) and `cust_bob` (Bob Martinez).

Each warehouse stocks 100 of most products, but the gaps are deliberate so you can exercise
the single-warehouse and closest-warehouse logic:

| Product (id) | Price | `wh_nyc`<br>East Coast (NY) | `wh_chicago`<br>Central (Chicago) | `wh_la`<br>West Coast (LA) |
| --- | --- | --- | --- | --- |
| Widget (`prod_widget`) | $19.99 | 100 | 100 | 100 |
| Gadget (`prod_gadget`) | $49.50 | 100 | 100 | **0** |
| Gizmo (`prod_gizmo`) | $9.00 | 100 | 100 | 100 |
| Doohickey (`prod_doohickey`) | $120.00 | **0** | **5** | 100 |

The shipping address is geocoded by a mock that recognizes these cities by name: **New York**,
**Chicago**, **Los Angeles**, **Boston**, **San Francisco**. Use one of them in the `city`
field to control which warehouse is closest.

### Scenarios to try

- **Closest warehouse wins** — order `prod_widget` + `prod_gadget` (LA has no Gadget, so only
  NY and Chicago qualify). Ship to **New York** → fulfilled from `wh_nyc`; ship to
  **Los Angeles** → fulfilled from `wh_chicago` (the nearer of the two that can fulfill).
- **Must be a single warehouse** — order `prod_gadget` + `prod_doohickey`. Only Chicago stocks
  both, so it's chosen regardless of the address.
- **No warehouse can fulfill (`409`)** — order `prod_doohickey` with quantity `> 100`, or
  `prod_gadget` + `prod_doohickey` with Doohickey quantity `> 5` (NY has no Doohickey, LA has
  no Gadget, and Chicago only stocks 5 Doohickeys).
- **Payment declined (`402`)** — any valid order using card `4000000000000002`; the order is
  recorded as `PAYMENT_FAILED` and the reserved stock is restored.
