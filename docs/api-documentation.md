# API

Interactive docs: `/swagger-ui.html`. All endpoints except login, health and docs need `Authorization: Bearer <jwt>`.

| Method | Endpoint | Notes |
|---|---|---|
| POST | /api/auth/login | returns JWT, role, hospitalId |
| POST | /api/auth/register | ADMIN only |
| GET/POST | /api/hospitals | POST ADMIN only; non-admins see their own facility |
| GET/POST | /api/medicines | POST ADMIN only |
| POST | /api/inventory/batches | create/adjust a batch (audited) |
| GET | /api/inventory/{hospitalId} | facility-level access enforced |
| GET | /api/predictions/stockout?hospitalId&demandMultiplier | what-if via multiplier |
| GET | /api/predictions/expiry?hospitalId | |
| GET | /api/redistribution/recommendations | |
| GET/POST | /api/redistribution/proposals | |
| PATCH | /api/redistribution/proposals/{id} | body `{"status":"APPROVED"\|"REJECTED"}`; admin or source facility manager |
| GET | /api/procurement/recommendations | |
