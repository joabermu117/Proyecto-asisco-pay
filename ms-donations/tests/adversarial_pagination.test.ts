// tests/adversarial_pagination.test.ts
/**
 * Adversarial Empirical Stress Test Suite for Milestone 1 (M1)
 * Targets:
 *  - ms-donations/src/utils/pagination.ts
 *  - ms-donations/src/dtos/common.dto.ts
 */

import assert from 'node:assert';
import process from 'node:process';
import {
  parsePagination,
  buildPaginationMeta,
  type PaginationParams,
  type ParsedPagination,
  type PaginationMeta,
} from '../src/utils/pagination.js';
import {
  createSuccessResponse,
  createErrorResponse,
  type ApiResponse,
} from '../src/dtos/common.dto.js';

console.log('================================================================');
console.log('--- ADVERSARIAL STRESS TEST SUITE: M1 PAGINATION & DTO SUITE ---');
console.log('================================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runTest(name: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [PASS] ${name}`);
  } catch (err: any) {
    failedTests++;
    console.error(`  [FAIL] ${name}:`, err.message || err);
  }
}

// ============================================================================
// SUITE 1: Extreme Inputs & Malformed Types
// ============================================================================
console.log('>>> SUITE 1: Extreme Inputs & Malformed Types');

runTest('1.1 NaN values in page and limit fall back to safe defaults', () => {
  const result = parsePagination({ page: NaN, limit: NaN });
  assert.strictEqual(result.isPaginated, true, 'isPaginated must be true if property was supplied');
  assert.strictEqual(result.page, 1, 'page should fall back to 1');
  assert.strictEqual(result.limit, 20, 'limit should fall back to default 20');
  assert.strictEqual(result.skip, 0, 'skip should be 0');
  assert.strictEqual(result.take, 20, 'take should be 20');
});

runTest('1.2 Infinity and -Infinity in page and limit do not produce invalid numbers', () => {
  const resInf = parsePagination({ page: Infinity, limit: Infinity });
  assert.strictEqual(resInf.isPaginated, true);
  assert.strictEqual(resInf.page, 1, 'Infinite page must revert to 1');
  assert.strictEqual(resInf.limit, 20, 'Infinite limit must revert to defaultLimit');
  assert.strictEqual(resInf.skip, 0);
  assert.strictEqual(resInf.take, 20);

  const resNegInf = parsePagination({ page: -Infinity, limit: -Infinity });
  assert.strictEqual(resNegInf.isPaginated, true);
  assert.strictEqual(resNegInf.page, 1, '-Infinite page must revert to 1');
  assert.strictEqual(resNegInf.limit, 20, '-Infinite limit must revert to defaultLimit');
  assert.strictEqual(resNegInf.skip, 0);
  assert.strictEqual(resNegInf.take, 20);
});

runTest('1.3 Negative numbers in page and limit are clamped to positive minimums', () => {
  const result = parsePagination({ page: -15, limit: -50 });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 1, 'Negative page must clamp to 1');
  assert.strictEqual(result.limit, 1, 'Negative limit must clamp to 1');
  assert.strictEqual(result.skip, 0, 'skip must be (1-1)*1 = 0');
  assert.strictEqual(result.take, 1);
});

runTest('1.4 Zero values clamp page to 1 and limit to 1', () => {
  const result = parsePagination({ page: 0, limit: 0 });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 1, 'Page 0 must clamp to 1');
  assert.strictEqual(result.limit, 1, 'Limit 0 must clamp to 1');
  assert.strictEqual(result.skip, 0);
  assert.strictEqual(result.take, 1);
});

runTest('1.5 Floating point numbers are properly floored to integers', () => {
  const result = parsePagination({ page: 4.89, limit: 15.99 });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 4, 'Float page must floor to integer');
  assert.strictEqual(result.limit, 15, 'Float limit must floor to integer');
  assert.strictEqual(result.skip, 45, 'skip must be (4-1)*15 = 45');
  assert.strictEqual(result.take, 15);

  const subOne = parsePagination({ page: 0.75, limit: 0.99 });
  assert.strictEqual(subOne.page, 1, 'Sub-1 page floored then clamped to 1');
  assert.strictEqual(subOne.limit, 1, 'Sub-1 limit floored then clamped to 1');
  assert.strictEqual(subOne.skip, 0);
  assert.strictEqual(subOne.take, 1);
});

runTest('1.6 Non-numeric string inputs (alphabetic, SQLi, XSS) fall back cleanly', () => {
  const inputs = [
    { page: 'foo', limit: 'bar' },
    { page: "1' OR '1'='1", limit: "'; DROP TABLE users;--" },
    { page: '<script>alert(1)</script>', limit: '{"$gt": ""}' },
  ];

  for (const input of inputs) {
    const result = parsePagination(input);
    assert.strictEqual(result.isPaginated, true);
    assert.strictEqual(result.page, 1);
    assert.strictEqual(result.limit, 20);
    assert.strictEqual(result.skip, 0);
    assert.strictEqual(result.take, 20);
  }
});

runTest('1.7 Gigantic numeric strings that overflow to Infinity are safely handled', () => {
  const hugeNumStr = '9'.repeat(1000);
  const result = parsePagination({ page: hugeNumStr, limit: hugeNumStr });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 1, 'Overflowing page string must fall back to 1');
  assert.strictEqual(result.limit, 20, 'Overflowing limit string must fall back to 20');
  assert.strictEqual(result.skip, 0);
  assert.strictEqual(result.take, 20);
});

runTest('1.8 Objects, arrays, functions, and symbols passed as query parameters', () => {
  const objInput = parsePagination({ page: { nested: 1 } as any, limit: [10, 20] as any });
  assert.strictEqual(objInput.isPaginated, true);
  assert.strictEqual(objInput.page, 1);
  assert.strictEqual(objInput.limit, 20);

  const arrSingleInput = parsePagination({ page: ['3'] as any, limit: ['25'] as any });
  assert.strictEqual(arrSingleInput.isPaginated, true);
  assert.strictEqual(arrSingleInput.page, 3);
  assert.strictEqual(arrSingleInput.limit, 25);
  assert.strictEqual(arrSingleInput.skip, 50);
});

// ============================================================================
// SUITE 2: Boundary Clamping & Limits
// ============================================================================
console.log('\n>>> SUITE 2: Boundary Clamping & Limits');

runTest('2.1 Default limit of 20 when limit is omitted but page is specified', () => {
  const result = parsePagination({ page: 3 });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 3);
  assert.strictEqual(result.limit, 20);
  assert.strictEqual(result.skip, 40);
  assert.strictEqual(result.take, 20);
});

runTest('2.2 Boundary: Limit exactly at 100 (allowed maximum)', () => {
  const result = parsePagination({ page: 1, limit: 100 });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 1);
  assert.strictEqual(result.limit, 100);
  assert.strictEqual(result.take, 100);
});

runTest('2.3 Boundary: Limit exceeding 100 is clamped to 100', () => {
  const result101 = parsePagination({ page: 2, limit: 101 });
  assert.strictEqual(result101.limit, 100);
  assert.strictEqual(result101.skip, 100);

  const result10000 = parsePagination({ page: 1, limit: 10000 });
  assert.strictEqual(result10000.limit, 100);
  assert.strictEqual(result10000.skip, 0);
});

runTest('2.4 Custom defaultLimit and maxLimit parameters', () => {
  const custom = parsePagination({ page: 2, limit: 80 }, 10, 50);
  assert.strictEqual(custom.page, 2);
  assert.strictEqual(custom.limit, 50, 'Should clamp to custom maxLimit 50');
  assert.strictEqual(custom.skip, 50);

  const customDefault = parsePagination({ page: 2 }, 15, 50);
  assert.strictEqual(customDefault.limit, 15, 'Should use custom defaultLimit 15');
  assert.strictEqual(customDefault.skip, 15);
});

// ============================================================================
// SUITE 3: Opt-in Toggling & Backwards Compatibility
// ============================================================================
console.log('\n>>> SUITE 3: Opt-in Toggling & Backwards Compatibility');

runTest('3.1 Completely unpaginated: undefined query', () => {
  const result = parsePagination(undefined);
  assert.strictEqual(result.isPaginated, false);
  assert.strictEqual(result.page, 1);
  assert.strictEqual(result.limit, 20);
  assert.strictEqual(result.skip, 0);
  assert.strictEqual(result.take, 20);
});

runTest('3.2 Completely unpaginated: empty object', () => {
  const result = parsePagination({});
  assert.strictEqual(result.isPaginated, false);
});

runTest('3.3 Completely unpaginated: null and undefined properties', () => {
  const res1 = parsePagination({ page: undefined, limit: undefined, pageSize: undefined });
  assert.strictEqual(res1.isPaginated, false);

  const res2 = parsePagination({ page: null, limit: null });
  assert.strictEqual(res2.isPaginated, false);
});

runTest('3.4 Completely unpaginated: empty strings do not trigger pagination', () => {
  const result = parsePagination({ page: '', limit: '', pageSize: '' });
  assert.strictEqual(result.isPaginated, false);
  assert.strictEqual(result.page, 1);
  assert.strictEqual(result.limit, 20);
});

runTest('3.5 Opt-in triggered when only page is provided', () => {
  const result = parsePagination({ page: '1' });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 1);
  assert.strictEqual(result.limit, 20);
});

runTest('3.6 Opt-in triggered when only limit is provided', () => {
  const result = parsePagination({ limit: '50' });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 1);
  assert.strictEqual(result.limit, 50);
});

runTest('3.7 Opt-in triggered when page is provided but limit is empty string', () => {
  const result = parsePagination({ page: '2', limit: '' });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 2);
  assert.strictEqual(result.limit, 20);
});

// ============================================================================
// SUITE 4: PageSize Alias Precedence
// ============================================================================
console.log('\n>>> SUITE 4: PageSize Alias Precedence');

runTest('4.1 pageSize alias is recognized when limit is omitted', () => {
  const result = parsePagination({ page: 2, pageSize: 30 });
  assert.strictEqual(result.isPaginated, true);
  assert.strictEqual(result.page, 2);
  assert.strictEqual(result.limit, 30);
  assert.strictEqual(result.skip, 30);
  assert.strictEqual(result.take, 30);
});

runTest('4.2 limit takes precedence over pageSize if both are provided', () => {
  const result = parsePagination({ limit: 15, pageSize: 45 });
  assert.strictEqual(result.limit, 15);
});

runTest('4.3 limit empty string falls back to pageSize if pageSize provided', () => {
  const result = parsePagination({ limit: '', pageSize: 40 });
  assert.strictEqual(result.limit, 40);
});

// ============================================================================
// SUITE 5: Total Pages & Navigation Formulas (buildPaginationMeta)
// ============================================================================
console.log('\n>>> SUITE 5: Total Pages & Navigation Formulas');

runTest('5.1 total = 0, limit = 20 -> totalPages = 1, hasNext = false, hasPrev = false', () => {
  const meta = buildPaginationMeta(0, 1, 20);
  assert.deepStrictEqual(meta, {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
});

runTest('5.2 total = 1, limit = 20 -> totalPages = 1, hasNext = false, hasPrev = false', () => {
  const meta = buildPaginationMeta(1, 1, 20);
  assert.deepStrictEqual(meta, {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
});

runTest('5.3 total = 20, limit = 20 -> totalPages = 1, hasNext = false, hasPrev = false', () => {
  const meta = buildPaginationMeta(20, 1, 20);
  assert.deepStrictEqual(meta, {
    page: 1,
    limit: 20,
    total: 20,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
});

runTest('5.4 total = 21, limit = 20 -> totalPages = 2, hasNext = true, hasPrev = false on page 1', () => {
  const meta = buildPaginationMeta(21, 1, 20);
  assert.deepStrictEqual(meta, {
    page: 1,
    limit: 20,
    total: 21,
    totalPages: 2,
    hasNext: true,
    hasPrev: false,
  });
});

runTest('5.5 total = 21, limit = 20 -> totalPages = 2, hasNext = false, hasPrev = true on page 2', () => {
  const meta = buildPaginationMeta(21, 2, 20);
  assert.deepStrictEqual(meta, {
    page: 2,
    limit: 20,
    total: 21,
    totalPages: 2,
    hasNext: false,
    hasPrev: true,
  });
});

runTest('5.6 Middle page navigation: total = 100, page = 3, limit = 20 -> hasNext = true, hasPrev = true', () => {
  const meta = buildPaginationMeta(100, 3, 20);
  assert.deepStrictEqual(meta, {
    page: 3,
    limit: 20,
    total: 100,
    totalPages: 5,
    hasNext: true,
    hasPrev: true,
  });
});

runTest('5.7 Adversarial buildPaginationMeta: Negative numbers, zero limits, and NaNs', () => {
  const metaNeg = buildPaginationMeta(-50, -10, -5);
  assert.strictEqual(metaNeg.total, 0);
  assert.strictEqual(metaNeg.page, 1);
  assert.strictEqual(metaNeg.limit, 1);
  assert.strictEqual(metaNeg.totalPages, 1);

  const metaZeroLim = buildPaginationMeta(10, 1, 0);
  assert.strictEqual(metaZeroLim.limit, 1, 'Limit 0 must default to 1 to avoid division by zero');
  assert.strictEqual(metaZeroLim.totalPages, 10);

  const metaNaN = buildPaginationMeta(NaN, NaN, NaN);
  assert.strictEqual(metaNaN.total, 0);
  assert.strictEqual(metaNaN.page, 1);
  assert.strictEqual(metaNaN.limit, 1);
  assert.strictEqual(metaNaN.totalPages, 1);
});

// ============================================================================
// SUITE 6: Envelope Integrity & Response Structure
// ============================================================================
console.log('\n>>> SUITE 6: Envelope Integrity & Response Structure');

runTest('6.1 createSuccessResponse without meta has NO pagination key (strict backward compatibility)', () => {
  const data = [{ id: 'don-1' }, { id: 'don-2' }];
  const response = createSuccessResponse(data);

  assert.strictEqual(response.success, true);
  assert.deepStrictEqual(response.data, data);
  assert.ok(response.meta, 'meta must exist');
  assert.ok(typeof response.meta!.timestamp === 'string', 'timestamp must exist');
  assert.ok(!Number.isNaN(Date.parse(response.meta!.timestamp)), 'timestamp must be valid date');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(response.meta!, 'pagination'), false, 'meta MUST NOT have pagination key');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(response.meta!, 'requestId'), false, 'meta MUST NOT have requestId key');
});

runTest('6.2 createSuccessResponse with requestId only has NO pagination key', () => {
  const response = createSuccessResponse([], { requestId: 'req-abc-123' });
  assert.strictEqual(response.meta?.requestId, 'req-abc-123');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(response.meta!, 'pagination'), false);
});

runTest('6.3 createSuccessResponse with pagination includes intact pagination metadata', () => {
  const paginationMeta: PaginationMeta = {
    page: 2,
    limit: 20,
    total: 45,
    totalPages: 3,
    hasNext: true,
    hasPrev: true,
  };

  const response = createSuccessResponse(['item1', 'item2'], {
    requestId: 'req-xyz-789',
    pagination: paginationMeta,
  });

  assert.strictEqual(response.success, true);
  assert.deepStrictEqual(response.data, ['item1', 'item2']);
  assert.strictEqual(response.meta?.requestId, 'req-xyz-789');
  assert.deepStrictEqual(response.meta?.pagination, paginationMeta);
});

runTest('6.4 Envelope handles null data, primitive data, and empty arrays', () => {
  const resNull = createSuccessResponse(null);
  assert.strictEqual(resNull.data, null);

  const resNumber = createSuccessResponse(42);
  assert.strictEqual(resNumber.data, 42);

  const resEmpty = createSuccessResponse([]);
  assert.deepStrictEqual(resEmpty.data, []);
});

// ============================================================================
// SUITE 7: Property-Based Fuzzing Harness (10,000 Invariant Checks)
// ============================================================================
console.log('\n>>> SUITE 7: Property-Based Invariant Fuzzing (10,000 cases)');

runTest('7.1 Mathematical invariants hold across 10,000 random & adversarial inputs', () => {
  const testPool: unknown[] = [
    undefined,
    null,
    '',
    '0',
    '1',
    '-1',
    '100',
    '101',
    '999999',
    NaN,
    Infinity,
    -Infinity,
    'abc',
    ' 20 ',
    0,
    1,
    -10,
    50,
    100,
    500,
    2.5,
    -0.1,
    [],
    {},
    ['5'],
    ['1', '2'],
  ];

  for (let i = 0; i < 10000; i++) {
    const rawPage = testPool[Math.floor(Math.random() * testPool.length)];
    const rawLimit = testPool[Math.floor(Math.random() * testPool.length)];
    const rawPageSize = testPool[Math.floor(Math.random() * testPool.length)];

    const parsed = parsePagination({
      page: rawPage,
      limit: rawLimit,
      pageSize: rawPageSize,
    });

    // Invariant 1: page is integer >= 1
    assert.ok(
      Number.isInteger(parsed.page) && parsed.page >= 1,
      `Invariant violation: page ${parsed.page} must be integer >= 1`
    );

    // Invariant 2: limit is integer between 1 and 100
    assert.ok(
      Number.isInteger(parsed.limit) && parsed.limit >= 1 && parsed.limit <= 100,
      `Invariant violation: limit ${parsed.limit} must be integer in [1, 100]`
    );

    // Invariant 3: take equals limit
    assert.strictEqual(parsed.take, parsed.limit, 'take must equal limit');

    // Invariant 4: skip equals (page - 1) * limit
    assert.strictEqual(
      parsed.skip,
      (parsed.page - 1) * parsed.limit,
      'skip must equal (page - 1) * limit'
    );

    // Invariant 5: skip is non-negative
    assert.ok(parsed.skip >= 0, `skip ${parsed.skip} must be >= 0`);

    // Invariant 6: isPaginated is boolean
    assert.strictEqual(typeof parsed.isPaginated, 'boolean');

    // Invariant 7: buildPaginationMeta with random total
    const randomTotal = Math.floor(Math.random() * 1000) - 50;
    const meta = buildPaginationMeta(randomTotal, parsed.page, parsed.limit);

    assert.ok(meta.page >= 1, 'meta.page must be >= 1');
    assert.ok(meta.limit >= 1, 'meta.limit must be >= 1');
    assert.ok(meta.total >= 0, 'meta.total must be >= 0');
    assert.ok(meta.totalPages >= 1, 'meta.totalPages must be >= 1');
    assert.strictEqual(
      meta.hasNext,
      meta.page < meta.totalPages,
      'hasNext must match page < totalPages'
    );
    assert.strictEqual(
      meta.hasPrev,
      meta.page > 1,
      'hasPrev must match page > 1'
    );
  }
});

// ============================================================================
// SUMMARY
// ============================================================================
console.log('\n================================================================');
console.log(`TOTAL ADVERSARIAL TESTS RUN: ${totalTests}`);
console.log(`PASSED: ${passedTests}`);
console.log(`FAILED: ${failedTests}`);
console.log('================================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
