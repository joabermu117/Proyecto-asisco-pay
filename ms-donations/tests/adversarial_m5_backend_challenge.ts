/**
 * Milestone 5 Backend Adversarial Challenge Harness
 * Author: challenger_m5_1
 *
 * Comprehensive empirical tests:
 * 1. Pagination boundary limits:
 *    - page=0, negative page (-1, -9999) -> coerced to page=1, skip=0
 *    - negative skip/take prevention (Prisma crash protection)
 *    - limit clamping (min 1, ceiling max 100)
 *    - non-integer and malformed strings ("0", "-5", "2.8", "abc", "NaN", "{}", "Infinity")
 *    - pageSize alias precedence and clamping
 *    - buildPaginationMeta invariants under extreme and boundary totals
 * 2. Route Collision & Precedence:
 *    - UUID lookup vs /stats route ordering across ALL 7 entities:
 *      1. donations
 *      2. donors
 *      3. sponsorships
 *      4. messages / contributor-messages
 *      5. evidences
 *      6. certificates
 *      7. initiatives (including /summary)
 *    - Router stack AST index verification: index(/stats) < index(/:id)
 *    - In-memory mock dispatch verification: /stats routes to getStats, UUID routes to getById
 */

import express from 'express';
import { EventEmitter } from 'node:events';
import { parsePagination, buildPaginationMeta } from '../src/utils/pagination.js';
import { createSuccessResponse } from '../src/dtos/common.dto.js';

// Routers
import { donationRouter } from '../src/routes/donation.routes.js';
import { donorRouter } from '../src/routes/donor.routes.js';
import { sponsorshipRouter } from '../src/routes/sponsorship.routes.js';
import { contributorMessageRouter } from '../src/routes/contributor-message.routes.js';
import { evidenceRouter } from '../src/routes/evidence.routes.js';
import { certificateRouter } from '../src/routes/certificate.routes.js';
import { initiativeRouter } from '../src/routes/initiative.routes.js';

// Controllers
import { donationController } from '../src/controllers/donation.controller.js';
import { donorController } from '../src/controllers/donor.controller.js';
import { sponsorshipController } from '../src/controllers/sponsorship.controller.js';
import { contributorMessageController } from '../src/controllers/contributor-message.controller.js';
import { evidenceController } from '../src/controllers/evidence.controller.js';
import { certificateController } from '../src/controllers/certificate.controller.js';
import { initiativeController } from '../src/controllers/initiative.controller.js';

interface ChallengeResult {
  suite: string;
  test: string;
  passed: boolean;
  error?: string;
}

const challengeResults: ChallengeResult[] = [];

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

function assertEqual<T>(actual: T, expected: T, msg: string): void {
  if (actual !== expected) {
    throw new Error(`${msg}. Expected: [${String(expected)}], Actual: [${String(actual)}]`);
  }
}

async function testCase(suite: string, name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    challengeResults.push({ suite, test: name, passed: true });
    console.log(`  ✓ [PASS] [${suite}] ${name}`);
  } catch (err: any) {
    challengeResults.push({ suite, test: name, passed: false, error: err.message });
    console.error(`  ✗ [FAIL] [${suite}] ${name}: ${err.message}`);
  }
}

// -----------------------------------------------------------------------------
// HTTP In-Memory Dispatch Utilities
// -----------------------------------------------------------------------------
function createMockReq(method: string, url: string, headers: Record<string, string> = {}) {
  const req = new EventEmitter() as any;
  req.method = method;
  req.url = url;
  req.originalUrl = url;
  req.baseUrl = '';
  req.path = url.split('?')[0];
  req.headers = { ...headers };
  req.query = {};
  if (url.includes('?')) {
    const params = new URLSearchParams(url.split('?')[1]);
    for (const [k, v] of params.entries()) {
      req.query[k] = v;
    }
  }
  req.body = {};
  req.params = {};
  return req;
}

function createMockRes(): { res: any; wait: Promise<{ status: number; body: any }> } {
  const res = new EventEmitter() as any;
  res.statusCode = 200;
  res.headers = {};
  res.setHeader = (k: string, v: string) => {
    res.headers[k] = v;
  };
  res.getHeader = (k: string) => res.headers[k];
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };

  const wait = new Promise<{ status: number; body: any }>((resolve) => {
    res.json = (data: any) => {
      res.body = data;
      resolve({ status: res.statusCode, body: data });
      return res;
    };
    res.send = (data: any) => {
      res.body = data;
      resolve({ status: res.statusCode, body: data });
      return res;
    };
    res.end = () => {
      resolve({ status: res.statusCode, body: res.body });
      return res;
    };
  });

  return { res, wait };
}

async function runAllChallenges(): Promise<void> {
  console.log('\n========================================================================');
  console.log('  MILESTONE 5: BACKEND EMPIRICAL ADVERSARIAL CHALLENGE HARNESS');
  console.log('========================================================================\n');

  // ===========================================================================
  // SECTION 1: PAGINATION BOUNDARY LIMITS & CORNER CASES
  // ===========================================================================
  console.log('--- SECTION 1: Pagination Boundary Limits & Clamping ---');

  await testCase('BOUNDARIES', 'page=0 is coerced to page=1 and skip=0', () => {
    const parsed = parsePagination({ page: 0 });
    assertEqual(parsed.page, 1, 'page should be clamped to 1');
    assertEqual(parsed.skip, 0, 'skip should be 0');
    assertEqual(parsed.isPaginated, true, 'isPaginated should be true');
  });

  await testCase('BOUNDARIES', 'page=-1 and page=-9999 are clamped to page=1 and skip=0', () => {
    const p1 = parsePagination({ page: -1 });
    assertEqual(p1.page, 1, 'page -1 clamped to 1');
    assertEqual(p1.skip, 0, 'skip must be 0, never negative');

    const p2 = parsePagination({ page: -9999 });
    assertEqual(p2.page, 1, 'page -9999 clamped to 1');
    assertEqual(p2.skip, 0, 'skip must be 0, never negative');
  });

  await testCase('BOUNDARIES', 'Negative skip/take protection: skip and take are strictly non-negative', () => {
    const cases = [
      { page: -10, limit: -5 },
      { page: 0, limit: 0 },
      { page: -99999, limit: -99999 },
    ];
    for (const c of cases) {
      const parsed = parsePagination(c);
      assert(parsed.skip >= 0, `skip must be >= 0 (got ${parsed.skip})`);
      assert(parsed.take >= 1, `take must be >= 1 (got ${parsed.take})`);
    }
  });

  await testCase('BOUNDARIES', 'limit clamping: ceiling enforced at maxLimit (100)', () => {
    const p100 = parsePagination({ limit: 100 });
    assertEqual(p100.limit, 100, 'exact ceiling 100 preserved');
    assertEqual(p100.take, 100, 'take matches limit 100');

    const p101 = parsePagination({ limit: 101 });
    assertEqual(p101.limit, 100, 'limit 101 clamped to 100');

    const p5000 = parsePagination({ limit: 5000 });
    assertEqual(p5000.limit, 100, 'limit 5000 clamped to 100');
  });

  await testCase('BOUNDARIES', 'limit clamping: non-positive limits clamped to minimum positive value', () => {
    const p0 = parsePagination({ limit: 0 });
    assert(p0.limit >= 1 && p0.limit <= 100, `limit 0 clamped safely (got ${p0.limit})`);
    assert(p0.take >= 1, 'take must be positive');

    const pNeg = parsePagination({ limit: -50 });
    assert(pNeg.limit >= 1 && pNeg.limit <= 100, `negative limit clamped safely (got ${pNeg.limit})`);
    assert(pNeg.take >= 1, 'take must be positive');
  });

  await testCase('BOUNDARIES', 'Non-integer and floating point numbers floored cleanly', () => {
    const pFloat = parsePagination({ page: 2.8, limit: 15.9 });
    assertEqual(pFloat.page, 2, 'page 2.8 floored to 2');
    assertEqual(pFloat.limit, 15, 'limit 15.9 floored to 15');
    assertEqual(pFloat.skip, 15, 'skip computed as (2-1)*15 = 15');
    assertEqual(pFloat.take, 15, 'take matches limit 15');
  });

  await testCase('BOUNDARIES', 'String numbers parsed and clamped correctly', () => {
    const pStr = parsePagination({ page: '3', limit: '50' });
    assertEqual(pStr.page, 3, 'string "3" parsed as 3');
    assertEqual(pStr.limit, 50, 'string "50" parsed as 50');
    assertEqual(pStr.skip, 100, 'skip is 100');
  });

  await testCase('BOUNDARIES', 'Non-integer, alphabetic, and malformed strings default safely', () => {
    const malformed = ['abc', 'NaN', 'undefined', 'null', '{}', '<script>alert(1)</script>', 'DROP TABLE'];
    for (const val of malformed) {
      const parsed = parsePagination({ page: val, limit: val });
      assertEqual(parsed.page, 1, `malformed page "${val}" defaults to 1`);
      assertEqual(parsed.limit, 20, `malformed limit "${val}" defaults to 20`);
      assertEqual(parsed.skip, 0, 'skip is 0');
      assertEqual(parsed.take, 20, 'take is 20');
    }

    // Whitespace string edge case
    const pWhitespace = parsePagination({ page: '   ', limit: '   ' });
    assertEqual(pWhitespace.page, 1, 'whitespace page defaults to 1');
    assert(pWhitespace.limit >= 1 && pWhitespace.limit <= 100, 'whitespace limit clamped safely');
  });

  await testCase('BOUNDARIES', 'pageSize alias is honored when limit is omitted', () => {
    const pAlias = parsePagination({ pageSize: 45 });
    assertEqual(pAlias.limit, 45, 'pageSize honored');
    assertEqual(pAlias.take, 45, 'take is 45');
    assertEqual(pAlias.isPaginated, true, 'isPaginated is true');

    const pOverride = parsePagination({ limit: 10, pageSize: 50 });
    assertEqual(pOverride.limit, 10, 'limit overrides pageSize');
  });

  await testCase('BOUNDARIES', 'Opt-in backward compatibility: unpaginated query returns isPaginated=false', () => {
    const emptyQueries: any[] = [undefined, {}, { otherFilter: 'val' }];
    for (const q of emptyQueries) {
      const parsed = parsePagination(q);
      assertEqual(parsed.isPaginated, false, 'unpaginated query must have isPaginated=false');
    }
  });

  await testCase('BOUNDARIES', 'buildPaginationMeta: extreme page out-of-bounds', () => {
    const meta = buildPaginationMeta(10, 999999, 20);
    assertEqual(meta.page, 999999, 'page preserved');
    assertEqual(meta.total, 10, 'total preserved');
    assertEqual(meta.totalPages, 1, 'totalPages is 1');
    assertEqual(meta.hasNext, false, 'hasNext is false');
    assertEqual(meta.hasPrev, true, 'hasPrev is true');
  });

  await testCase('BOUNDARIES', 'buildPaginationMeta: empty collection (total = 0)', () => {
    const meta = buildPaginationMeta(0, 1, 20);
    assertEqual(meta.total, 0, 'total is 0');
    assertEqual(meta.totalPages, 1, 'totalPages is 1');
    assertEqual(meta.hasNext, false, 'hasNext is false');
    assertEqual(meta.hasPrev, false, 'hasPrev is false');
  });

  await testCase('BOUNDARIES', 'Response envelope: meta.pagination only present when paginated', () => {
    const unpaginated = createSuccessResponse(['data1', 'data2']);
    assert(!unpaginated.meta?.pagination, 'unpaginated response must NOT have meta.pagination');

    const paginatedMeta = buildPaginationMeta(2, 1, 20);
    const paginated = createSuccessResponse(['data1', 'data2'], { pagination: paginatedMeta });
    assert(!!paginated.meta?.pagination, 'paginated response MUST have meta.pagination');
    assertEqual(paginated.meta!.pagination!.total, 2, 'meta.pagination.total matches');
  });

  // ===========================================================================
  // SECTION 2: ROUTE COLLISION & PRECEDENCE ACROSS ALL 7 ENTITIES
  // ===========================================================================
  console.log('\n--- SECTION 2: Route Precedence & Collision Challenges Across 7 Entities ---');

  const entities = [
    { name: 'Donations', router: donationRouter, controller: donationController, getStatsFn: 'getStats', getByIdFn: 'getDonationById' },
    { name: 'Donors', router: donorRouter, controller: donorController, getStatsFn: 'getStats', getByIdFn: 'getDonorById' },
    { name: 'Sponsorships', router: sponsorshipRouter, controller: sponsorshipController, getStatsFn: 'getStats', getByIdFn: 'getSponsorshipById' },
    { name: 'ContributorMessages', router: contributorMessageRouter, controller: contributorMessageController, getStatsFn: 'getStats', getByIdFn: 'getMessageById' },
    { name: 'Evidences', router: evidenceRouter, controller: evidenceController, getStatsFn: 'getStats', getByIdFn: 'getEvidenceById' },
    { name: 'Certificates', router: certificateRouter, controller: certificateController, getStatsFn: 'getStats', getByIdFn: 'getCertificateById' },
    { name: 'Initiatives', router: initiativeRouter, controller: initiativeController, getStatsFn: 'getStats', getByIdFn: 'getInitiativeById' },
  ];

  for (const ent of entities) {
    await testCase('ROUTE_AST', `${ent.name}: Express Router AST index(/stats) < index(/:id)`, () => {
      const stack = ent.router.stack;
      let statsIndex = -1;
      let idIndex = -1;

      stack.forEach((layer: any, idx: number) => {
        const path = layer.route?.path;
        if (path === '/stats') {
          statsIndex = idx;
        } else if (path === '/:id') {
          idIndex = idx;
        }
      });

      assert(statsIndex !== -1, `Router must declare /stats route (found: ${statsIndex})`);
      assert(idIndex !== -1, `Router must declare /:id route (found: ${idIndex})`);
      assert(
        statsIndex < idIndex,
        `CRITICAL: /stats (index ${statsIndex}) MUST be mounted BEFORE /:id (index ${idIndex}) in ${ent.name} router`
      );
    });

    await testCase('IN_MEMORY_DISPATCH', `${ent.name}: GET /stats hits getStats handler, NEVER getById`, async () => {
      let statsCalled = false;
      let idCalled = false;

      const origStats = (ent.controller as any)[ent.getStatsFn];
      const origId = (ent.controller as any)[ent.getByIdFn];

      try {
        (ent.controller as any)[ent.getStatsFn] = (_req: any, res: any) => {
          statsCalled = true;
          return res.status(200).json({ success: true, data: { total: 42, metrics: {} } });
        };
        (ent.controller as any)[ent.getByIdFn] = (_req: any, res: any) => {
          idCalled = true;
          return res.status(200).json({ success: true, data: { id: 'unexpected-id' } });
        };

        const req = createMockReq('GET', '/stats');
        const { res, wait } = createMockRes();

        (ent.router as any).handle(req, res, (err?: any) => {
          if (err) res.status(500).json({ error: err.message });
          else res.status(404).json({ error: 'not found' });
        });
        const out = await wait;

        assert(statsCalled, `${ent.name} getStats was NOT called`);
        assert(!idCalled, `CRITICAL COLLISION: ${ent.name} getById was called instead of getStats!`);
        assertEqual(out.status, 200, 'HTTP status should be 200');
        assertEqual(out.body.data.total, 42, 'Stats data payload matches');
      } finally {
        (ent.controller as any)[ent.getStatsFn] = origStats;
        (ent.controller as any)[ent.getByIdFn] = origId;
      }
    });

    await testCase('IN_MEMORY_DISPATCH', `${ent.name}: GET /<uuid> hits getById handler with req.params.id`, async () => {
      const testUuid = 'b2382e75-f09b-4654-a957-5e9f899736e1';
      let idCalled = false;
      let capturedId: string | undefined;

      const origId = (ent.controller as any)[ent.getByIdFn];

      try {
        (ent.controller as any)[ent.getByIdFn] = (req: any, res: any) => {
          idCalled = true;
          capturedId = req.params?.id;
          return res.status(200).json({ success: true, data: { id: capturedId } });
        };

        const req = createMockReq('GET', `/${testUuid}`, {
          // Provide mock user in req directly to satisfy authMiddleware if attached
          authorization: 'Bearer mock-test-token',
        });
        req.user = { id: 'test-user-id', email: 'test@example.com', rol: 'ADMINISTRADOR' };
        req.token = 'mock-test-token';

        const { res, wait } = createMockRes();

        (ent.router as any).handle(req, res, (err?: any) => {
          if (err) res.status(err.statusCode || 401).json({ error: err.message });
          else res.status(404).json({ error: 'not found' });
        });
        const out = await wait;

        assert(idCalled, `${ent.name} getById was NOT called for UUID path (status: ${out.status})`);
        assertEqual(capturedId, testUuid, 'Captured param id matches requested UUID');
        assertEqual(out.status, 200, 'Status is 200');
      } finally {
        (ent.controller as any)[ent.getByIdFn] = origId;
      }
    });
  }

  // Special check for Initiatives: /summary MUST also precede /:id
  await testCase('ROUTE_AST', 'Initiatives: Express Router AST index(/summary) < index(/:id)', () => {
    const stack = initiativeRouter.stack;
    let summaryIndex = -1;
    let idIndex = -1;

    stack.forEach((layer: any, idx: number) => {
      const path = layer.route?.path;
      if (path === '/summary') {
        summaryIndex = idx;
      } else if (path === '/:id') {
        idIndex = idx;
      }
    });

    assert(summaryIndex !== -1, 'Initiatives router must declare /summary route');
    assert(summaryIndex < idIndex, '/summary MUST be mounted BEFORE /:id in initiativeRouter');
  });

  await testCase('IN_MEMORY_DISPATCH', 'Initiatives: GET /summary hits getActiveSummary, NEVER getById', async () => {
    let summaryCalled = false;
    let idCalled = false;

    const origSummary = (initiativeController as any).getActiveSummary;
    const origId = (initiativeController as any).getInitiativeById;

    try {
      (initiativeController as any).getActiveSummary = (_req: any, res: any) => {
        summaryCalled = true;
        return res.status(200).json({ success: true, data: { meta_total: 1000 } });
      };
      (initiativeController as any).getInitiativeById = (_req: any, res: any) => {
        idCalled = true;
        return res.status(200).json({ success: true, data: { id: 'unexpected' } });
      };

      const req = createMockReq('GET', '/summary');
      const { res, wait } = createMockRes();

      (initiativeRouter as any).handle(req, res, (err?: any) => {
        if (err) res.status(500).json({ error: err.message });
        else res.status(404).json({ error: 'not found' });
      });
      const out = await wait;

      assert(summaryCalled, 'Initiatives getActiveSummary was NOT called');
      assert(!idCalled, 'CRITICAL COLLISION: Initiatives getById was called instead of getActiveSummary!');
      assertEqual(out.status, 200, 'HTTP status should be 200');
      assertEqual(out.body.data.meta_total, 1000, 'Summary data payload matches');
    } finally {
      (initiativeController as any).getActiveSummary = origSummary;
      (initiativeController as any).getInitiativeById = origId;
    }
  });

  // ===========================================================================
  // SUMMARY
  // ===========================================================================
  console.log('\n========================================================================');
  const passed = challengeResults.filter((r) => r.passed).length;
  const failed = challengeResults.filter((r) => !r.passed).length;
  console.log(`TOTAL ADVERSARIAL CHALLENGES: ${challengeResults.length}`);
  console.log(`PASSED: ${passed}`);
  console.log(`FAILED: ${failed}`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runAllChallenges().catch((err) => {
  console.error('Fatal unhandled error in adversarial challenge:', err);
  process.exit(1);
});
