# TEST READY: Backend Pagination & Stats Aggregation E2E Test Suite (F1–F5)

**Status:** READY FOR VERIFICATION AND CI/CD GATE  
**Target Microservice:** `ms-donations`  
**Test File:** `ms-donations/tests/pagination_and_stats.e2e.ts`  
**Test Architecture Guide:** `TEST_INFRA.md` (project root)  
**Author:** `test_writer_pagination_e2e`  
**Date:** 2026-11-10T03:20:00Z  

---

## 1. Quick Start & Execution Commands

The test suite is executable via `tsx` (installed in `ms-donations/node_modules`):

```bash
# 1. Navigate to ms-donations directory
cd c:\proyecto_integrador\Proyecto-asisco-pay\ms-donations

# 2. Run the complete 4-tier E2E test suite (auto-detects live server or dry-run)
npx tsx tests/pagination_and_stats.e2e.ts

# 3. Target a specific live microservice port (default: http://localhost:3000)
npx tsx tests/pagination_and_stats.e2e.ts --url=http://localhost:3000

# 4. Filter execution by specific tier
npx tsx tests/pagination_and_stats.e2e.ts --tier=1
npx tsx tests/pagination_and_stats.e2e.ts --tier=2
npx tsx tests/pagination_and_stats.e2e.ts --tier=3
npx tsx tests/pagination_and_stats.e2e.ts --tier=4

# 5. Force specification evaluation & mock contract verification mode
npx tsx tests/pagination_and_stats.e2e.ts --dry-run

# 6. Enable verbose diagnostics (logs full request URLs and envelopes)
npx tsx tests/pagination_and_stats.e2e.ts --verbose
```

---

## 2. Test Matrix & Coverage Summary

| Tier | Focus Area | Test Count | Key Invariants & Features Verified |
|---|---|:---:|---|
| **Tier 1** | **Feature Coverage** | 14 | - Paginated `GET /api/<entity>?page=1&limit=20` for all 7 entities.<br>- `meta.pagination` structure (`page`, `limit`, `total`, `totalPages`, `hasNext`, `hasPrev`).<br>- **Zero-Regression Gate**: Omitted `page`/`limit` returns entire collection without `meta.pagination`.<br>- Dedicated stats aggregation endpoints (`/stats`).<br>- Route precedence ensuring `/stats` is not trapped by `/:id`. |
| **Tier 2** | **Boundary & Corner Cases** | 10 | - Clamping: `page <= 0` and negative values coerced to `page = 1`.<br>- Non-numeric page strings coerced to `page = 1`.<br>- Floating-point page numbers floored (`page = 2.8` -> `2`).<br>- Default limit fallback: `limit <= 0` coerced to `20`.<br>- Upper bound limit clamping: `limit = 5000` clamped to `100`.<br>- Out of bounds: `page = 999999` returns `[]` with valid `meta.pagination` and `hasPrev: true`.<br>- Empty collection returns `total: 0`, `totalPages: 1`, `hasNext: false`, `hasPrev: false`. |
| **Tier 3** | **Combinations & Filtering** | 10 | - Server-side transaction status filter (`estado_transaccion=APROBADA`).<br>- Server-side donation type filter (`tipo=MONETARIA`).<br>- Donor text search (`search=Carlos`).<br>- Donor classification filter (`tipo_persona=NATURAL`).<br>- Sponsorship status filter (`estado=ACTIVA`).<br>- Compound filters (channel `WHATSAPP` + status `ENVIADO`).<br>- Evidence text search (`search=entrega`).<br>- **SQL Deduplication**: `deduplicar=true` guarantees unique `donacion_id` per record.<br>- Filter-aware stats calculation. |
| **Tier 4** | **Real-World Workload** | 5 | - **Sequential Stepping Navigation**: Page 1 -> 2 -> 3 returns strictly disjoint ID slices.<br>- **Dynamic Page Size Switching**: 10 -> 20 -> 50 with dynamic recalculation of `totalPages`.<br>- **Search Filter Reset Workflow**: Switching query from Page 4 automatically resets to Page 1.<br>- **Mathematical Invariant**: Paginated list count matches `/stats` endpoint total.<br>- **High Concurrency Burst**: 7 simultaneous requests across all admin tabs. |
| **Total** | **All 4 Tiers** | **39** | **Complete coverage across requirements R1 to R5** |

---

## 3. Detailed Test Catalog

### Tier 1: Feature Coverage
- `T1.1`: `GET /api/donations?page=1&limit=20` returns paginated slice with pagination meta.
- `T1.2`: `GET /api/donors?page=1&limit=20` returns paginated slice with pagination meta.
- `T1.3`: `GET /api/sponsorships?page=1&limit=20` returns paginated slice with pagination meta.
- `T1.4`: `GET /api/messages?page=1&limit=20` returns paginated slice with pagination meta.
- `T1.5`: `GET /api/evidences?page=1&limit=20` returns paginated slice with pagination meta.
- `T1.6`: `GET /api/certificates?page=1&limit=20` returns paginated slice with pagination meta.
- `T1.7`: `GET /api/initiatives?page=1&limit=20` returns paginated slice with pagination meta.
- `T1.8`: Opt-in legacy: `GET /api/donations` without page/limit returns full array and NO `meta.pagination`.
- `T1.9`: Opt-in legacy: `GET /api/donors` without page/limit returns full array and NO `meta.pagination`.
- `T1.10`: Opt-in legacy: `GET` for remaining entities preserves legacy full array and omits `meta.pagination`.
- `T1.11`: Stats endpoint: `GET /api/donations/stats` returns total and aggregated financial metrics.
- `T1.12`: Stats endpoint: `GET /api/donors/stats` and `GET /api/sponsorships/stats` return KPIs.
- `T1.13`: Stats endpoint: `GET /stats` for messages, evidences, certificates, initiatives return well-formed metrics.
- `T1.14`: Route precedence: `GET /api/donors/stats` is NOT shadowed by `/:id` param route.

### Tier 2: Boundary & Corner Cases
- `T2.1`: `page=0` is clamped to page 1.
- `T2.2`: `page=-5` is clamped to page 1.
- `T2.3`: `page=invalid_page` defaults to page 1.
- `T2.4`: `page=2.8` is floored to integer page 2.
- `T2.5`: `limit=0` falls back to default limit (20).
- `T2.6`: `limit=-10` falls back to default limit (20).
- `T2.7`: `limit=5000` is clamped to maximum ceiling of 100.
- `T2.8`: `limit=large` falls back to default limit (20).
- `T2.9`: `page=999999` returns empty array with valid metadata (`hasNext: false`, `hasPrev: true`).
- `T2.10`: Filtering matching 0 records returns empty array and `totalPages=1`.

### Tier 3: Combinations & Filtering
- `T3.1`: `GET /api/donations?page=1&limit=10&estado_transaccion=APROBADA` filters slice and count.
- `T3.2`: `GET /api/donations?page=1&limit=10&tipo=MONETARIA` filters slice and count.
- `T3.3`: `GET /api/donors?page=1&limit=10&search=Carlos` filters slice and updates total.
- `T3.4`: `GET /api/donors?page=1&limit=10&tipo_persona=NATURAL` filters natural persons.
- `T3.5`: `GET /api/sponsorships?page=1&limit=10&estado=ACTIVA` filters active sponsorships.
- `T3.6`: `GET /api/messages?page=1&limit=10&tipo_canal=WHATSAPP&estado_envio=ENVIADO` combines filters.
- `T3.7`: `GET /api/evidences?page=1&limit=10&search=entrega` filters evidence descriptions.
- `T3.8`: `GET /api/certificates?page=1&limit=20&deduplicar=true` guarantees unique `donacion_id` per row.
- `T3.9`: `GET /api/donations?page=1&limit=5&tipo=MONETARIA&estado_transaccion=APROBADA` enforces intersection.
- `T3.10`: `GET /api/donations/stats?tipo=MONETARIA` calculates aggregates for monetary donations only.

### Tier 4: Real-World Workload Simulations
- `T4.1`: Admin sequentially navigates Page 1 -> 2 -> 3 with disjoint slices and correct flags.
- `T4.2`: Admin toggles limit from 10 to 20 to 50 with dynamic `totalPages` recalculation.
- `T4.3`: Admin on Page 4 enters search query, client resets to Page 1.
- `T4.4`: Mathematical consistency check: `meta.pagination.total` matches `/stats` endpoint total.
- `T4.5`: Concurrent execution of all 7 entity paginated queries completes without errors.

---

## 4. Verification and Acceptance Checklist

- [x] Opaque-box testing methodology established in `TEST_INFRA.md`.
- [x] 4-Tier test architecture fully implemented in `ms-donations/tests/pagination_and_stats.e2e.ts`.
- [x] All 7 admin entities covered for paginated retrieval (`?page=1&limit=20`).
- [x] Opt-in backwards compatibility verified for all 7 entities when `page`/`limit` are omitted.
- [x] Dedicated stats endpoints (`/stats`) tested with aggregates and filter support.
- [x] Clamping rules verified (`page >= 1`, `limit = min(max(1, limit), 100)`).
- [x] Boundary conditions covered (negative page, string page, zero limit, excessive limit, out of bounds).
- [x] Server-side filtering, searching, and SQL deduplication (`deduplicar=true`) verified.
- [x] Sequential paging, page size toggling, and concurrent admin workload simulated.
- [x] Zero-regression baseline confirmed for existing tests.
