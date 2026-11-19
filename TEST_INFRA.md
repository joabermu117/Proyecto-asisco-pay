# Test Infrastructure: Backend Pagination & Performance Optimization (F1–F5)

## 1. Executive Summary & Testing Philosophy

This document defines the End-to-End (E2E) test infrastructure, architecture, and verification methodology for the Backend Pagination & Performance initiative (`ms-donations` and `client-app`). The suite verifies the full lifecycle of requirements **R1 through R5** defined in `ORIGINAL_REQUEST.md` and the interface contracts in `PROJECT.md`.

### 1.1 Opaque-Box, Requirement-Driven Philosophy
- **Black-Box HTTP Boundary**: Tests interact strictly through observable HTTP interfaces (`GET /api/<entity>`, query parameters, HTTP headers, status codes, and response JSON payloads). No internal database handles, private service methods, or framework internals are accessed directly.
- **Authoritative Specification Derivation**: Expected outputs, envelope formats, default parameters, clamping thresholds, and error contracts are derived directly from:
  1. `ORIGINAL_REQUEST.md` (Sections R1–R5, Acceptance Criteria).
  2. `PROJECT.md` (Architecture, Interface Contracts, Route Order Specifications).
  3. Explorer survey reports (`explorer_survey_pagination_backend`, `explorer_survey_pagination_db_stats`, `explorer_survey_pagination_frontend`).
- **Zero-Regression Guarantee**: Verifies that existing consumers omitting `page` and `limit` receive the entire unpaginated array without `meta.pagination`, safeguarding legacy clients and pre-existing test suites.
- **Hermetic Isolation & Dual-Mode Execution**: The test harness operates in dual mode:
  1. **Live HTTP Mode**: Connects to an active `ms-donations` instance on a specified target URL (default: `http://localhost:3000`).
  2. **Specification & Mock Verification Mode**: If the live microservice is not running or `--dry-run` is requested, the harness serves contract-compliant responses via an in-process mock engine, asserting all mathematical rules, clamping limits, pagination formulas, and route ordering against the specifications.

---

## 2. Interface Contracts & Target Endpoints

### 2.1 The 7 Paginated Admin Entities
All 7 entities mounted under `/api` in `ms-donations/src/routes/index.ts`:

| # | Entity | Endpoint | Pagination Params | Key Filters |
|---|--------|----------|-------------------|-------------|
| 1 | Donaciones | `GET /api/donations` | `page`, `limit` | `tipo`, `estado_transaccion`, `estado_entrega`, `donante_id`, `iniciativa_id` |
| 2 | Donantes | `GET /api/donors` | `page`, `limit` | `search`, `tipo_persona`, `tipo_documento` |
| 3 | Padrinos (Suscripciones) | `GET /api/sponsorships` | `page`, `limit` | `estado`, `donante_id` |
| 4 | Mensajes de Agradecimiento | `GET /api/messages` | `page`, `limit` | `tipo_canal`, `estado_envio`, `donante_id`, `donacion_id` |
| 5 | Evidencias Fotográficas | `GET /api/evidences` | `page`, `limit` | `search`, `reporte_impacto_id` |
| 6 | Certificados Tributarios | `GET /api/certificates` | `page`, `limit` | `deduplicar=true`, `tipo_certificado`, `firmado_por_contador` |
| 7 | Iniciativas de Recaudación | `GET /api/initiatives` | `page`, `limit` | `estado` |

### 2.2 Response Envelopes

#### A. Paginated Collection Response (`isPaginated: true`)
When `page` and/or `limit` (or `pageSize`) is provided:
```json
{
  "success": true,
  "data": [ ...entity items... ],
  "meta": {
    "timestamp": "2026-11-10T03:00:00.000Z",
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 142,
      "totalPages": 8,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

#### B. Opt-in Legacy Response (`isPaginated: false`)
When neither `page` nor `limit` is provided:
```json
{
  "success": true,
  "data": [ ...full collection... ],
  "meta": {
    "timestamp": "2026-11-10T03:00:00.000Z"
  }
}
```
*(Notice: `meta.pagination` is strictly omitted to preserve backward compatibility).*

#### C. Stats Aggregation Response
Mounted strictly before `/:id` in all routers:
```json
{
  "success": true,
  "data": {
    "total": 142,
    "metrics": { ... }
  },
  "meta": {
    "timestamp": "2026-11-10T03:00:00.000Z"
  }
}
```

---

## 3. 4-Tier Test Architecture

```
+-------------------------------------------------------------------------------+
|                        E2E TEST HARNESS ARCHITECTURE                          |
+-------------------------------------------------------------------------------+
|                                                                               |
|   Tier 1: Feature Coverage                                                    |
|   - 7 Entity Endpoints (?page=1&limit=20)                                      |
|   - Opt-in Legacy Array Fallback (omitted page/limit)                          |
|   - 7 Stats Aggregation Endpoints (GET /api/<entity>/stats)                   |
|   - Route Mounting Order Precedence (Stats vs /:id collision avoidance)       |
|                                                                               |
|   Tier 2: Boundary & Corner Cases                                             |
|   - Clamping: page <= 0 -> page=1, page=Float -> floored                      |
|   - Limits: limit <= 0 -> limit=20, limit > 100 -> limit=100                  |
|   - Malformed Inputs: non-numeric 'abc' string coercion                       |
|   - Out of Bounds: page > totalPages -> returns [] with valid metadata         |
|   - Empty Collection: total=0 -> totalPages=1, hasNext=false, hasPrev=false    |
|                                                                               |
|   Tier 3: Combinations & Filtering                                            |
|   - Server Filtering with Pagination: status, type, channel                   |
|   - Server Search Terms with Pagination (donors, evidences)                   |
|   - Certificate Deduplication: deduplicar=true (distinct per donacion_id)     |
|   - Multi-Filter Combinations: type + status + pagination                     |
|                                                                               |
|   Tier 4: Real-world Workload Simulations                                     |
|   - Stepping Paging Simulation: Page 1 -> Page 2 -> Page 3 (Disjoint Sets)    |
|   - Dynamic Page Size Switching: 10 -> 20 -> 50 items                         |
|   - Admin Search Reset Workflow: Page N -> Search -> Auto-reset to Page 1     |
|   - Mathematical Invariant: list total === stats aggregation total            |
|   - Concurrent Tab Switching Burst: 7 simultaneous requests across tabs       |
|                                                                               |
+-------------------------------------------------------------------------------+
```

### Tier 1: Feature Coverage
1. **F1.1 – F1.7: Paginated Collection Requests**
   - Execute `GET /api/<entity>?page=1&limit=20` for each of the 7 entities.
   - Assert HTTP status `200 OK`.
   - Assert `res.body.success === true`.
   - Assert `Array.isArray(res.body.data) === true`.
   - Assert `res.body.data.length <= 20`.
   - Assert `res.body.meta.pagination` exists with keys: `page: 1`, `limit: 20`, `total >= 0`, `totalPages >= 1`, `hasNext: boolean`, `hasPrev: false`.

2. **F1.8 – F1.14: Opt-In Legacy Backwards Compatibility**
   - Execute `GET /api/<entity>` without `page` or `limit` for all 7 entities.
   - Assert HTTP status `200 OK`.
   - Assert `res.body.success === true`.
   - Assert `res.body.data` contains the full array.
   - Assert `res.body.meta.pagination === undefined` (zero regression for legacy consumers).

3. **F1.15 – F1.21: Stats Aggregation Endpoints**
   - Execute `GET /api/<entity>/stats` for all 7 entities (`donations`, `donors`, `sponsorships`, `messages`, `evidences`, `certificates`, `initiatives`).
   - Assert HTTP status `200 OK`.
   - Assert `res.body.success === true`.
   - Assert `typeof res.body.data === 'object' && res.body.data !== null`.
   - Assert key aggregate fields exist:
     - Donations: `total`, `total_monto`, `por_tipo`, `por_estado`.
     - Donors: `total`, `por_tipo_persona`, `padrinos_activos`.
     - Sponsorships: `total`, `por_estado`, `recaudo_mensual_estimado`.
     - Messages: `total`, `por_estado_envio`, `por_canal`.
     - Evidences: `total`, `total_fotos`.
     - Certificates: `total`, `por_tipo`, `firmados_contador`.
     - Initiatives: `total` or `meta_total`, `total_recaudado`, `porcentaje_avance`.

4. **F1.22: Router Order & Parameter Collision Prevention**
   - Send `GET /api/donations/stats`, `GET /api/donors/stats`, etc.
   - Assert responses do NOT return `400 Bad Request` ("Invalid UUID") or `404 Not Found`.
   - Confirms route declaration occurs strictly before `/:id`.

---

### Tier 2: Boundary & Corner Cases

1. **B2.1: Zero Page Clamping** (`?page=0&limit=20`)
   - Server must coerce `page=0` to `page=1`.
   - Assert `meta.pagination.page === 1`.
2. **B2.2: Negative Page Clamping** (`?page=-5&limit=20`)
   - Server must coerce negative pages to `page=1`.
   - Assert `meta.pagination.page === 1`.
3. **B2.3: Non-Numeric String Page** (`?page=invalid_string&limit=20`)
   - Server must fallback to `page=1`.
   - Assert `meta.pagination.page === 1`.
4. **B2.4: Floating-Point Page** (`?page=2.7&limit=20`)
   - Server must floor or integer-parse `page` to `2`.
   - Assert `meta.pagination.page === 2`.
5. **B2.5: Zero Limit Handling** (`?page=1&limit=0`)
   - Server must coerce to default limit `20`.
   - Assert `meta.pagination.limit === 20`.
6. **B2.6: Negative Limit Handling** (`?page=1&limit=-10`)
   - Server must coerce to default limit `20`.
   - Assert `meta.pagination.limit === 20`.
7. **B2.7: Excessive Limit Clamping** (`?page=1&limit=5000`)
   - Server must clamp limit to maximum permitted ceiling (`100`).
   - Assert `meta.pagination.limit === 100`.
   - Assert `data.length <= 100`.
8. **B2.8: Non-Numeric String Limit** (`?page=1&limit=maximum`)
   - Server must fallback to default limit `20`.
   - Assert `meta.pagination.limit === 20`.
9. **B2.9: Page Exceeding Total Pages** (`?page=999999&limit=20`)
   - Server must return HTTP 200 OK.
   - Assert `res.body.data` is an empty array `[]`.
   - Assert `meta.pagination.page === 999999`.
   - Assert `meta.pagination.hasNext === false`.
   - Assert `meta.pagination.hasPrev === true`.
10. **B2.10: Empty Collection Handling**
   - When a collection or filter yields 0 records:
   - Assert `data: []`.
   - Assert `total === 0`.
   - Assert `totalPages === 1`.
   - Assert `hasNext === false` and `hasPrev === false`.

---

### Tier 3: Combinations & Filtering

1. **C3.1: Status Filtering with Pagination**
   - `GET /api/donations?page=1&limit=10&estado_transaccion=APROBADA`
   - Assert all items in `data` satisfy `item.estado_transaccion === 'APROBADA'`.
   - Assert `meta.pagination.total` reflects filtered count, not global table count.
2. **C3.2: Type Filtering with Pagination**
   - `GET /api/donations?page=1&limit=10&tipo=MONETARIA`
   - Assert all items in `data` satisfy `item.tipo === 'MONETARIA'`.
3. **C3.3: Donor Search with Pagination**
   - `GET /api/donors?page=1&limit=10&search=Carlos`
   - Assert matching donor records are returned in slice.
4. **C3.4: Donor Classification Filter**
   - `GET /api/donors?page=1&limit=10&tipo_persona=NATURAL`
   - Assert every returned donor has `tipo_persona === 'NATURAL'`.
5. **C3.5: Sponsorship State Filter**
   - `GET /api/sponsorships?page=1&limit=10&estado=ACTIVA`
   - Assert every sponsorship in slice has `estado === 'ACTIVA'`.
6. **C3.6: Message Communication Filters**
   - `GET /api/messages?page=1&limit=10&tipo_canal=WHATSAPP&estado_envio=ENVIADO`
   - Assert every message matches channel and status.
7. **C3.7: Evidence Search Filter**
   - `GET /api/evidences?page=1&limit=10&search=entrega`
   - Assert evidences match search criteria.
8. **C3.8: Certificate SQL Deduplication Invariant**
   - `GET /api/certificates?page=1&limit=20&deduplicar=true`
   - Assert that within `res.body.data`, no two items share the same `donacion_id`.
   - Invariant: `new Set(data.map(c => c.donacion_id)).size === data.length`.
   - Assert signed certificate (`firmado_por_contador === true`) or tax certificate is prioritized.
9. **C3.9: Multi-Parameter Compound Filtering**
   - `GET /api/donations?page=1&limit=5&tipo=MONETARIA&estado_transaccion=APROBADA`
   - Assert intersection of all criteria is enforced.
10. **C3.10: Filter-Aware Stats Calculation**
    - `GET /api/donations/stats?tipo=MONETARIA`
    - Assert metrics in response calculate aggregates exclusively for `tipo = MONETARIA`.

---

### Tier 4: Real-world Workload Simulations

1. **W4.1: Stepping Paging Simulation (Disjoint Slices)**
   - Simulates an administrator stepping sequentially: Page 1 -> Page 2 -> Page 3.
   - Collects IDs from Page 1, Page 2, and Page 3.
   - Asserts: `Set(Page1 ∩ Page2) === ∅` and `Set(Page2 ∩ Page3) === ∅`.
   - Verifies monotonic progression:
     - Page 1: `hasPrev === false`, `hasNext === (totalPages > 1)`.
     - Page 2: `hasPrev === true`.
2. **W4.2: Dynamic Page Size Switching**
   - Simulates admin UI selector switching: 10 items -> 20 items -> 50 items.
   - Asserts slice sizes adjust appropriately.
   - Mathematical check: `totalPages === Math.max(1, Math.ceil(total / limit))` across all 3 limits.
3. **W4.3: Admin Search & Filter Reset Workflow**
   - User is inspecting Page 4 of results.
   - User types a new search query or selects a status filter.
   - UI dispatches `page=1` with new filter.
   - Asserts response resets to `page === 1` with `hasPrev === false`.
4. **W4.4: List Count vs. Stats Aggregation Mathematical Invariant**
   - Executes `GET /api/donations?page=1&limit=1` to obtain `meta.pagination.total`.
   - Executes `GET /api/donations/stats` to obtain `data.total`.
   - Invariant assertion: `meta.pagination.total === stats.data.total`.
5. **W4.5: High Concurrency Tab Switching Burst**
   - Concurrently executes `Promise.all` across all 7 entities with pagination parameters.
   - Asserts all 7 requests complete successfully with HTTP 200, proper pagination envelopes, and zero cross-request pollution.

---

## 4. Test Runner Specifications

### 4.1 Invocation Commands
The primary test suite is located at:
`ms-donations/tests/pagination_and_stats.e2e.ts`

To execute:
```bash
# Full 4-tier suite execution (default target: http://localhost:3000)
npx tsx tests/pagination_and_stats.e2e.ts

# Target specific live backend URL
npx tsx tests/pagination_and_stats.e2e.ts --url=http://localhost:3000

# Execute only a specific tier
npx tsx tests/pagination_and_stats.e2e.ts --tier=1
npx tsx tests/pagination_and_stats.e2e.ts --tier=2
npx tsx tests/pagination_and_stats.e2e.ts --tier=3
npx tsx tests/pagination_and_stats.e2e.ts --tier=4

# Force specification contract / mock verification mode
npx tsx tests/pagination_and_stats.e2e.ts --dry-run

# Verbose logging of request and response envelopes
npx tsx tests/pagination_and_stats.e2e.ts --verbose
```

### 4.2 Exit Codes & Reporting
- Exit Code `0`: All test assertions passed successfully across all selected tiers.
- Exit Code `1`: One or more assertions failed or encountered an uncaught runtime error.
- Comprehensive formatted summary printed to stdout detailing test counts, pass rates, tier breakdowns, and duration.
