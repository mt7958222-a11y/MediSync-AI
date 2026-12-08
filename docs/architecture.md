# Architecture

Modular monolith: one Spring Boot app with package boundaries; React talks to it over REST.

```
React  --HTTPS REST-->  Spring Boot  --> MongoDB
                        controller -> service -> intelligence
                        (optional) Spring AI / Gemini for explanations only
```

- **controller**: REST + validation, returns DTOs.
- **service**: workflows, facility-level access, audit trail.
- **intelligence**: demand forecast, risk score, safety stock, transfer matching, what-if scenarios, explanations.
- **security**: JWT (HS256) → `AuthUser` principal; roles ADMIN, FACILITY_MANAGER, PHARMACIST.

Workflow: batch entry → validation → consumption history → demand forecast → days of cover → expiry (FEFO) →
transfer matching → procurement need → explanation → human approval → audit.
