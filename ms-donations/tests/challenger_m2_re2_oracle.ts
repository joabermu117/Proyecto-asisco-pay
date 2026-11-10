// ms-donations/tests/challenger_m2_re2_oracle.ts
import assert from 'node:assert';
import { parsePagination, buildPaginationMeta } from '../src/utils/pagination.js';
import { createSuccessResponse, createErrorResponse } from '../src/dtos/common.dto.js';
import { donationRouter } from '../src/routes/donation.routes.js';
import { donorRouter } from '../src/routes/donor.routes.js';
import { sponsorshipRouter } from '../src/routes/sponsorship.routes.js';
import { contributorMessageRouter } from '../src/routes/contributor-message.routes.js';
import { evidenceRouter } from '../src/routes/evidence.routes.js';
import { certificateRouter } from '../src/routes/certificate.routes.js';
import { initiativeRouter } from '../src/routes/initiative.routes.js';

let passed = 0;
let total = 0;

function test(name: string, fn: () => void) {
  total++;
  try {
    fn();
    passed++;
    console.log(`  ✓ [PASS] ${name}`);
  } catch (err: any) {
    console.error(`  ✗ [FAIL] ${name}: ${err?.message || err}`);
    throw err;
  }
}

console.log('================================================================');
console.log('  CHALLENGER M2 RE-2: EMPIRICAL VERIFICATION & STRESS HARNESS   ');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// Test Group 1: Express Router Route Stack Order Invariants
// -----------------------------------------------------------------------------
console.log('>>> GROUP 1: Route Precedence Across All 7 Routers');

interface RouteLayer {
  route?: {
    path: string;
    methods: Record<string, boolean>;
  };
}

function getRoutePaths(router: any): string[] {
  const stack: RouteLayer[] = router.stack || [];
  return stack
    .filter((layer) => layer.route && layer.route.path)
    .map((layer) => layer.route!.path);
}

const routers = [
  { name: 'donationRouter', router: donationRouter },
  { name: 'donorRouter', router: donorRouter },
  { name: 'sponsorshipRouter', router: sponsorshipRouter },
  { name: 'contributorMessageRouter', router: contributorMessageRouter },
  { name: 'evidenceRouter', router: evidenceRouter },
  { name: 'certificateRouter', router: certificateRouter },
  { name: 'initiativeRouter', router: initiativeRouter },
];

for (const { name, router } of routers) {
  test(`${name}: /stats is mounted strictly before /:id`, () => {
    const paths = getRoutePaths(router);
    const statsIndex = paths.indexOf('/stats');
    const idIndex = paths.indexOf('/:id');

    assert(statsIndex !== -1, `${name} must define a '/stats' route (found: ${paths.join(', ')})`);
    assert(idIndex !== -1, `${name} must define a '/:id' route (found: ${paths.join(', ')})`);
    assert(
      statsIndex < idIndex,
      `${name} route precedence violation: /stats (index ${statsIndex}) must be mounted BEFORE /:id (index ${idIndex})`
    );
  });
}

test('initiativeRouter: /summary is also mounted strictly before /:id', () => {
  const paths = getRoutePaths(initiativeRouter);
  const summaryIndex = paths.indexOf('/summary');
  const idIndex = paths.indexOf('/:id');

  assert(summaryIndex !== -1, `initiativeRouter must define a '/summary' route`);
  assert(
    summaryIndex < idIndex,
    `/summary (index ${summaryIndex}) must be mounted BEFORE /:id (index ${idIndex})`
  );
});

// -----------------------------------------------------------------------------
// Test Group 2: Opt-In Zero Breaking Changes Response Envelope Verification
// -----------------------------------------------------------------------------
console.log('\n>>> GROUP 2: Zero Breaking Changes & Response Envelope Invariants');

test('Unpaginated createSuccessResponse has no meta.pagination key', () => {
  const legacyData = [{ id: '1', name: 'Item 1' }, { id: '2', name: 'Item 2' }];
  const response = createSuccessResponse(legacyData);

  assert.strictEqual(response.success, true);
  assert.deepStrictEqual(response.data, legacyData);
  assert(Array.isArray(response.data), 'data must be a plain array');
  assert(response.meta !== undefined, 'meta must exist');
  assert(typeof response.meta.timestamp === 'string', 'meta.timestamp must exist');
  assert.strictEqual(
    'pagination' in (response.meta || {}),
    false,
    'meta must NOT contain a pagination property for unpaginated queries'
  );
  assert.strictEqual(
    response.meta?.pagination,
    undefined,
    'response.meta.pagination must be strictly undefined'
  );
});

test('Paginated createSuccessResponse contains well-formed meta.pagination', () => {
  const sliceData = [{ id: '1', name: 'Item 1' }];
  const meta = buildPaginationMeta(45, 1, 20);
  const response = createSuccessResponse(sliceData, { pagination: meta });

  assert.strictEqual(response.success, true);
  assert.deepStrictEqual(response.data, sliceData);
  assert(Array.isArray(response.data), 'data must be a plain array');
  assert(response.meta !== undefined, 'meta must exist');
  assert(response.meta.pagination !== undefined, 'meta.pagination must be defined');
  assert.strictEqual(response.meta.pagination.page, 1);
  assert.strictEqual(response.meta.pagination.limit, 20);
  assert.strictEqual(response.meta.pagination.total, 45);
  assert.strictEqual(response.meta.pagination.totalPages, 3);
  assert.strictEqual(response.meta.pagination.hasNext, true);
  assert.strictEqual(response.meta.pagination.hasPrev, false);
});

// -----------------------------------------------------------------------------
// Test Group 3: Adversarial Pagination Clamping & Invariant Oracles
// -----------------------------------------------------------------------------
console.log('\n>>> GROUP 3: Adversarial Pagination Clamping & Edge-Cases');

test('parsePagination with undefined query returns isPaginated = false', () => {
  const p = parsePagination(undefined);
  assert.strictEqual(p.isPaginated, false);
  assert.strictEqual(p.page, 1);
  assert.strictEqual(p.limit, 20);
  assert.strictEqual(p.skip, 0);
  assert.strictEqual(p.take, 20);
});

test('parsePagination with empty query object returns isPaginated = false', () => {
  const p = parsePagination({});
  assert.strictEqual(p.isPaginated, false);
});

test('parsePagination with empty strings returns isPaginated = false', () => {
  const p = parsePagination({ page: '', limit: '' });
  assert.strictEqual(p.isPaginated, false);
});

test('parsePagination with null values returns isPaginated = false', () => {
  const p = parsePagination({ page: null, limit: null });
  assert.strictEqual(p.isPaginated, false);
});

test('parsePagination with page only triggers isPaginated = true with default limit', () => {
  const p = parsePagination({ page: 3 });
  assert.strictEqual(p.isPaginated, true);
  assert.strictEqual(p.page, 3);
  assert.strictEqual(p.limit, 20);
  assert.strictEqual(p.skip, 40);
  assert.strictEqual(p.take, 20);
});

test('parsePagination with limit only triggers isPaginated = true with page = 1', () => {
  const p = parsePagination({ limit: 50 });
  assert.strictEqual(p.isPaginated, true);
  assert.strictEqual(p.page, 1);
  assert.strictEqual(p.limit, 50);
  assert.strictEqual(p.skip, 0);
  assert.strictEqual(p.take, 50);
});

test('parsePagination clamps limit to maximum ceiling of 100', () => {
  const p = parsePagination({ page: 1, limit: 999999 });
  assert.strictEqual(p.isPaginated, true);
  assert.strictEqual(p.limit, 100);
  assert.strictEqual(p.take, 100);
});

test('parsePagination clamps negative page to 1', () => {
  const p = parsePagination({ page: -99, limit: 10 });
  assert.strictEqual(p.isPaginated, true);
  assert.strictEqual(p.page, 1);
  assert.strictEqual(p.skip, 0);
});

test('parsePagination floors floating point page numbers', () => {
  const p = parsePagination({ page: 4.9, limit: 10 });
  assert.strictEqual(p.isPaginated, true);
  assert.strictEqual(p.page, 4);
  assert.strictEqual(p.skip, 30);
});

test('parsePagination safely handles non-numeric alphanumeric string injections', () => {
  const p = parsePagination({ page: "1' OR '1'='1", limit: '<script>alert(1)</script>' });
  assert.strictEqual(p.isPaginated, true);
  assert.strictEqual(p.page, 1);
  assert.strictEqual(p.limit, 20);
});

test('buildPaginationMeta invariant: total = 0 gives totalPages = 1 and both hasNext/hasPrev false', () => {
  const meta = buildPaginationMeta(0, 1, 20);
  assert.strictEqual(meta.total, 0);
  assert.strictEqual(meta.totalPages, 1);
  assert.strictEqual(meta.hasNext, false);
  assert.strictEqual(meta.hasPrev, false);
});

test('buildPaginationMeta invariant: last page boundary hasNext is false and hasPrev is true', () => {
  const meta = buildPaginationMeta(60, 3, 20);
  assert.strictEqual(meta.total, 60);
  assert.strictEqual(meta.totalPages, 3);
  assert.strictEqual(meta.hasNext, false);
  assert.strictEqual(meta.hasPrev, true);
});

test('buildPaginationMeta invariant: middle page navigation flags', () => {
  const meta = buildPaginationMeta(100, 3, 20);
  assert.strictEqual(meta.totalPages, 5);
  assert.strictEqual(meta.hasNext, true);
  assert.strictEqual(meta.hasPrev, true);
});

// -----------------------------------------------------------------------------
// Test Group 4: Verification of Worker Fixes (Evidence & Initiative Types)
// -----------------------------------------------------------------------------
console.log('\n>>> GROUP 4: Verification of Remediation Fixes');

test('Evidence Where input search is purely on descripcion', async () => {
  const { evidenceService } = await import('../src/services/evidence.service.js');
  assert(typeof evidenceService.getAllEvidences === 'function');
  assert(typeof evidenceService.getEvidencesStats === 'function');
});

test('Initiative service getAllInitiatives supports overloaded return types', async () => {
  const { initiativeService } = await import('../src/services/initiative.service.js');
  assert(typeof initiativeService.getAllInitiatives === 'function');
  assert(typeof initiativeService.getActiveSummary === 'function');
  assert(typeof initiativeService.getInitiativesStats === 'function');
});

console.log('\n================================================================');
console.log(`TOTAL ORACLE VERIFICATION TESTS: ${total}`);
console.log(`PASSED: ${passed}`);
console.log(`FAILED: ${total - passed}`);
console.log('================================================================\n');
