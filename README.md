# 🥬 ShelfLife — Dynamic Food Rescue Pricing Engine

Small grocery stores post near-expiry items. Prices **auto-decay** as expiry
approaches, buyers get **instant reservations** with a locked pickup price,
and unsold stock is automatically **routed to donation partners** instead of
landfill.

**SDGs:** 12 (Responsible Consumption) · 2 (Zero Hunger) · 1 (No Poverty)

## How it works

```
Store posts item ──► MongoDB (TTL index on expireAt)
                          │
        decay worker (every N sec) recomputes price bands
                          │
        price change persists ──► CHANGE STREAM fires
                          │
              Socket.IO broadcasts "price_drop" to all buyers
                          │
        < 60 min left & unsold? ──► geospatial $near query
                          │
              routed to nearest food bank / shelter / kitchen
```

### Price decay bands

| Time to expiry | Price (% of original) |
|---|---|
| > 24h | 70% |
| 12–24h | 50% |
| 6–12h | 35% |
| 2–6h | 20% |
| 0–2h | 10% (last-rescue floor) |
| ≤ 60 min & unsold | routed to donation (price 0) |

## MongoDB superpowers used

- **TTL index** — `listingSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 })`
  makes documents literally disappear at expiry. No cron cleanup.
- **Change streams** — the watcher on `listings` detects every price drop and
  pushes it live over WebSocket (with `fullDocumentBeforeChange` for old price).
- **2dsphere geospatial indexes** — power "near me" browsing and nearest-partner
  donation routing (`$near`, `$maxDistance`).
- **Multi-document transactions** — reservations atomically decrement stock so
  two buyers can never over-reserve the same unit.
- **TTL on reservations** — unclaimed 2-hour pickup holds expire automatically.

## Project structure

```
├── server/
│   ├── index.js               # Express + Socket.IO entry
│   ├── seed.js                # demo data (3 stores, 6 listings, 3 partners)
│   ├── config/db.js
│   ├── models/                # Listing, Reservation, Donation, DonationPartner
│   ├── routes/                # listings, reservations, donations
│   └── services/
│       ├── pricing.js         # decay bands engine
│       ├── decayWorker.js     # periodic price recomputation
│       ├── donationRouter.js  # geospatial bulk-donation routing
│       └── changeStreams.js   # live price-drop broadcaster
├── client/                    # React + Vite buyer app
└── docker-compose.yml
```

## Quick start

### With Docker

```bash
docker compose up --build
```

Then open http://localhost:5173 — the API and MongoDB come up together.

### Local dev

```bash
# 1. MongoDB (replica set recommended for change streams)
mongod --replSet rs0
mongosh --eval 'rs.initiate()'

# 2. Backend
cd server
cp .env.example .env
npm install
npm run seed        # demo listings across all decay bands
npm run dev         # http://localhost:4000

# 3. Frontend (new terminal)
cd client
npm install
npm run dev         # http://localhost:5173
```

> Change streams require a replica set. A single-node replica set is fine for
> development — see the init command above.

## API reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/listings?lng=&lat=&maxKm=` | Active listings, optionally near you |
| `POST` | `/api/listings` | Store posts near-expiry stock |
| `POST` | `/api/reservations` | Atomic reserve + price lock (returns 6-digit pickup code) |
| `POST` | `/api/reservations/:code/pickup` | Confirm in-store pickup |
| `GET` | `/api/reservations/buyer/:buyerId` | Buyer's reservation history |
| `POST` | `/api/donations/partners` | Register food bank / shelter |
| `GET` | `/api/donations` | Donation routing history |

### Example: post an item

```bash
curl -X POST http://localhost:4000/api/listings \
  -H 'Content-Type: application/json' \
  -d '{
    "storeId": "store-1", "storeName": "Corner Grocer",
    "title": "Organic Sourdough Loaf", "category": "bakery",
    "quantity": 8, "originalPrice": 6.5, "expiresInHours": 5,
    "lng": -122.4194, "lat": 37.7749
  }'
```

### Example: reserve it

```bash
curl -X POST http://localhost:4000/api/reservations \
  -H 'Content-Type: application/json' \
  -d '{"listingId":"<id>","buyerId":"ada-1","buyerName":"Ada","quantity":2}'
# → { "pickupCode": "483920", "lockedPrice": 1.3, ... }
```

## WebSocket events (buyer app)

| Event | Payload | Meaning |
|---|---|---|
| `price_drop` | `{ listingId, title, oldPrice, newPrice }` | Live discount |
| `listing_new` | full listing doc | Fresh rescue posted |
| `listing_status` | `{ listingId, status }` | Sold / donated / expired |
| `listing_expired` | `{ listingId }` | TTL removed the doc |

## Hackathon extensions

- 📸 Vision-based expiry detection (snap a photo, auto-post)
- 🧮 ML decay curves per category instead of fixed bands
- 🏪 Store dashboard with revenue-recovery analytics
- 🚚 Donor-app matching with pickup scheduling
- 🔔 Push notifications at buyer's target discount threshold
