# MediSync AI

Predict shortages. Reduce wastage. Coordinate smarter supply.

A healthcare medicine supply intelligence platform: batch-level inventory across facilities, stockout forecasts,
expiry alerts, and reviewable transfer and procurement proposals. Calculations are deterministic Java rules; an LLM
may later explain results but never decides them. **All demo data is simulated.**

## Stack
Java 21 · Spring Boot 3.3 · Spring Security + JWT · MongoDB · React 18 + Vite + Tailwind

## Run it

**1. Database + backend (Docker)**
```bash
docker compose up --build        # MongoDB on :27017, API on :8080
```
or locally: start MongoDB, then `cd backend && mvn spring-boot:run` (Java 21, Maven 3.9+).

**2. Frontend**
```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173 (proxies /api to :8080)
```

API docs: http://localhost:8080/swagger-ui.html · Health: `GET /api/health`

## Demo logins (simulated data only — change before any real use)
| Role | Email | Password |
|---|---|---|
| Admin | admin@medisync.local | Admin@123 |
| Facility manager (Kanpur) | manager.kanpur@medisync.local | Manager@123 |
| Facility manager (Unnao) | manager.unnao@medisync.local | Manager@123 |

## What the seeded data demonstrates
- **Stockout:** Paracetamol at Kanpur has ~2.5 days of cover against a 5-day lead time (CRITICAL).
- **Transfer match:** Unnao holds a large paracetamol surplus; a proposal is recommended. Unnao's low insulin is matched to Bithoor.
- **Expiry alert:** an amoxicillin batch at Bithoor expires in 25 days but would take ~50 days to use.
- **Approval:** approve a proposal as admin (or the source facility's manager) to move stock and write the audit trail.

## Core rules (see `backend/.../intelligence`)
| Calculation | Logic |
|---|---|
| Days of cover | usable quantity ÷ average daily consumption (30-day window) |
| Risk | CRITICAL if cover < lead time; HIGH if < lead + safety days; MEDIUM if < 1.5× that; else LOW |
| Transferable surplus | usable stock − (demand over lead time + safety stock) |
| Expiry risk | FEFO cumulative days-to-consume > days to expiry (or expired) |
| Procurement | target stock − usable stock − confirmed incoming (≥ 0) |

These are baseline MVP rules, not clinical or regulatory standards. Set thresholds with domain experts.

## Safety by design
Role and facility-level access · expired/recalled/damaged batches are never recommended · a proposal is not stock until
approved · every inventory change and decision is audited (`stock_movements`) · secrets come from environment variables.

## Project layout
```
frontend/   React app (pages, components, services, context, hooks)
backend/    Spring Boot (controller, service, intelligence, entity, repository, dto, enums, security, exception, util)
database/   sample-data notes
docs/       architecture, API, database design
```

## Known MVP limits
- Purchase orders and suppliers are not modelled; incoming stock is treated as zero.
- No endpoint yet for entering consumption (the seeder generates 30 days of simulated history).
- Pending proposals are not yet subtracted from surplus when recommending new transfers.
- Optional Spring AI / Gemini explanation package (`ai/`) is not included.
