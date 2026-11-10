// client-app/tests/test_use_paginated_resource.js
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { usePaginatedResource } from '../src/features/admin/hooks/usePaginatedResource.js';

console.log('=== TEST SUITE 2: usePaginatedResource Hook Conformance & Lifecycle ===\n');

// =========================================================================
// PART 1: Conformance Check with Native React 19 Engine (renderToStaticMarkup)
// =========================================================================
console.log('[2.1] Verifying hook return contract with React 19 runtime...');

const REQUIRED_PROPERTIES = [
  'data',
  'pagination',
  'total',
  'totalPages',
  'page',
  'limit',
  'isLoading',
  'isFetching',
  'error',
  'setPage',
  'setLimit',
  'setFilters',
  'refetch',
];

let capturedHook = null;
function TestConsumer({ options = {}, fetcher = async () => ({ data: [], meta: null }) }) {
  capturedHook = usePaginatedResource(fetcher, options);
  return React.createElement('div', null, 'OK');
}

renderToStaticMarkup(React.createElement(TestConsumer));

assert(capturedHook !== null, 'Hook was not executed');

for (const prop of REQUIRED_PROPERTIES) {
  assert(
    prop in capturedHook,
    `Missing required property: "${prop}" in usePaginatedResource return object`
  );
  console.log(`  ✓ Property "${prop}" is present`);
}

// Check initial defaults
assert(Array.isArray(capturedHook.data), 'data should be an array');
assert.equal(capturedHook.page, 1, 'Default page should be 1');
assert.equal(capturedHook.limit, 20, 'Default limit should be 20');
assert.equal(capturedHook.total, 0, 'Initial total should be 0');
assert.equal(capturedHook.totalPages, 1, 'Initial totalPages should be 1');
assert.equal(capturedHook.isLoading, true, 'Initial isLoading should be true when enabled');
assert.equal(capturedHook.error, null, 'Initial error should be null');
assert.equal(typeof capturedHook.setPage, 'function', 'setPage must be a function');
assert.equal(typeof capturedHook.setLimit, 'function', 'setLimit must be a function');
assert.equal(typeof capturedHook.setFilters, 'function', 'setFilters must be a function');
assert.equal(typeof capturedHook.refetch, 'function', 'refetch must be a function');
console.log('  ✓ Initial state defaults verified with React 19');

// Test custom initial options
renderToStaticMarkup(
  React.createElement(TestConsumer, {
    options: {
      initialPage: 4,
      initialLimit: 50,
      enabled: false,
    },
  })
);
assert.equal(capturedHook.page, 4, 'Custom initialPage should be 4');
assert.equal(capturedHook.limit, 50, 'Custom initialLimit should be 50');
assert.equal(capturedHook.isLoading, false, 'isLoading should be false when enabled: false');
console.log('  ✓ Custom initial options (initialPage: 4, initialLimit: 50, enabled: false) verified');

// =========================================================================
// PART 2: Hook Lifecycle Harness (Async execution, Debounce, Concurrency)
// =========================================================================
console.log('\n[2.2] Stress testing hook lifecycle, debounce, and AbortController...');

function createHookHarness(hookFn, initialArgs) {
  let stateSlots = [];
  let refSlots = [];
  let effectSlots = [];
  let memoSlots = [];
  let callbackSlots = [];

  let stateIdx = 0;
  let refIdx = 0;
  let effectIdx = 0;
  let memoIdx = 0;
  let callbackIdx = 0;

  let currentResult = null;
  let isUnmounted = false;
  let isRendering = false;

  const mockDispatcher = {
    useState(initialValue) {
      const idx = stateIdx++;
      if (stateSlots.length <= idx) {
        const val = typeof initialValue === 'function' ? initialValue() : initialValue;
        stateSlots[idx] = val;
      }
      const setState = (nextVal) => {
        const prev = stateSlots[idx];
        const resolved = typeof nextVal === 'function' ? nextVal(prev) : nextVal;
        if (!Object.is(prev, resolved)) {
          stateSlots[idx] = resolved;
          queueReRender();
        }
      };
      return [stateSlots[idx], setState];
    },

    useRef(initialValue) {
      const idx = refIdx++;
      if (refSlots.length <= idx) {
        refSlots[idx] = { current: initialValue };
      }
      return refSlots[idx];
    },

    useEffect(effectFn, deps) {
      const idx = effectIdx++;
      const slot = effectSlots[idx] || { cleanup: null, deps: undefined };

      const depsChanged =
        !deps ||
        !slot.deps ||
        deps.length !== slot.deps.length ||
        deps.some((d, i) => !Object.is(d, slot.deps[i]));

      if (depsChanged) {
        effectSlots[idx] = {
          effectFn,
          deps,
          cleanup: slot.cleanup,
          needsRun: true,
        };
      }
    },

    useMemo(fn, deps) {
      const idx = memoIdx++;
      const slot = memoSlots[idx];
      const depsChanged =
        !slot ||
        !deps ||
        !slot.deps ||
        deps.length !== slot.deps.length ||
        deps.some((d, i) => !Object.is(d, slot.deps[i]));

      if (depsChanged) {
        const val = fn();
        memoSlots[idx] = { value: val, deps };
        return val;
      }
      return slot.value;
    },

    useCallback(fn, deps) {
      const idx = callbackIdx++;
      const slot = callbackSlots[idx];
      const depsChanged =
        !slot ||
        !deps ||
        !slot.deps ||
        deps.length !== slot.deps.length ||
        deps.some((d, i) => !Object.is(d, slot.deps[i]));

      if (depsChanged) {
        callbackSlots[idx] = { fn, deps };
        return fn;
      }
      return slot.fn;
    },
  };

  let reRenderQueued = false;
  function queueReRender() {
    if (reRenderQueued || isUnmounted || isRendering) return;
    reRenderQueued = true;
    queueMicrotask(() => {
      if (reRenderQueued && !isUnmounted) {
        reRenderQueued = false;
        render();
        runEffects();
      }
    });
  }

  let currentArgs = initialArgs;

  function render() {
    isRendering = true;
    stateIdx = 0;
    refIdx = 0;
    effectIdx = 0;
    memoIdx = 0;
    callbackIdx = 0;

    // Attach mockDispatcher to React 19 internals
    React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = mockDispatcher;

    currentResult = hookFn(...currentArgs);
    isRendering = false;
    return currentResult;
  }

  function runEffects() {
    for (let i = 0; i < effectSlots.length; i++) {
      const slot = effectSlots[i];
      if (slot && slot.needsRun) {
        if (typeof slot.cleanup === 'function') {
          slot.cleanup();
        }
        slot.needsRun = false;
        slot.cleanup = slot.effectFn() || null;
      }
    }
  }

  function unmount() {
    isUnmounted = true;
    for (const slot of effectSlots) {
      if (slot && typeof slot.cleanup === 'function') {
        slot.cleanup();
      }
    }
  }

  return {
    render() {
      const res = render();
      runEffects();
      return res;
    },
    getResult: () => currentResult,
    runEffects,
    unmount,
  };
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Test A: Normal paginated request resolves data, pagination, and resets loading
{
  let fetchCallCount = 0;
  let receivedParams = [];

  const mockFetcher = async (params) => {
    fetchCallCount++;
    receivedParams.push(params);
    await sleep(20);
    return {
      data: [{ id: '1', name: 'Item 1' }, { id: '2', name: 'Item 2' }],
      meta: {
        pagination: {
          page: params.page,
          limit: params.limit,
          total: 50,
          totalPages: 3,
          hasNext: true,
          hasPrev: false,
        },
      },
    };
  };

  const harness = createHookHarness(usePaginatedResource, [
    mockFetcher,
    { initialPage: 1, initialLimit: 20 },
  ]);

  const initial = harness.render();
  assert.equal(initial.page, 1);
  assert.equal(initial.limit, 20);

  // Wait for async execution
  await sleep(60);
  harness.render();
  const resolved = harness.getResult();

  assert.equal(fetchCallCount, 1, 'Fetcher should be called once');
  assert.equal(resolved.data.length, 2, 'Should receive 2 items');
  assert.equal(resolved.total, 50, 'Total should be 50');
  assert.equal(resolved.totalPages, 3, 'TotalPages should be 3');
  assert.equal(resolved.hasNext, true, 'hasNext should be true');
  assert.equal(resolved.hasPrev, false, 'hasPrev should be false');
  console.log('  ✓ Fetcher execution resolves data, total, totalPages, and pagination flags');

  // Test B: Page change fetches immediately
  resolved.setPage(2);
  harness.render();
  assert.equal(harness.getResult().page, 2, 'Page should be updated to 2');

  await sleep(60);
  harness.render();
  assert.equal(fetchCallCount, 2, 'Fetcher should be called for page 2');
  assert.equal(receivedParams[1].page, 2, 'Second call should request page 2');
  console.log('  ✓ setPage(2) triggers immediate fetch for page 2');

  // Test C: Limit change updates limit and resets page to 1
  resolved.setLimit(50);
  harness.render();
  assert.equal(harness.getResult().limit, 50, 'Limit should be 50');
  assert.equal(harness.getResult().page, 1, 'Page should reset to 1 when limit changes');

  await sleep(60);
  harness.render();
  assert.equal(receivedParams[2].limit, 50, 'Third call should have limit=50');
  assert.equal(receivedParams[2].page, 1, 'Third call should have page=1');
  console.log('  ✓ setLimit(50) updates limit and resets page to 1');

  // Test D: Boundary inputs for setPage & setLimit
  resolved.setPage(-5);
  harness.render();
  assert.equal(harness.getResult().page, 1, 'Invalid page (-5) should clamp to 1');

  resolved.setPage('invalid');
  harness.render();
  assert.equal(harness.getResult().page, 1, 'Invalid page ("invalid") should clamp to 1');

  resolved.setLimit(-10);
  harness.render();
  assert.equal(harness.getResult().limit, 20, 'Invalid limit (-10) should fallback to 20');
  console.log('  ✓ Boundary inputs (negative, NaN) safely clamped for page and limit');

  harness.unmount();
}

// Test E: Debounce on setFilters and reset to page 1
{
  let fetchCalls = [];
  const debounceFetcher = async (params) => {
    fetchCalls.push(params);
    return { data: [], meta: null };
  };

  const harness = createHookHarness(usePaginatedResource, [
    debounceFetcher,
    { debounceMs: 50, initialPage: 3 },
  ]);

  harness.render();
  await sleep(20);

  // Initial call with page 3
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].page, 3);

  // Mutate filters
  harness.getResult().setFilters({ search: 'query1' });
  harness.render();

  // Immediately after, fetch should NOT have happened yet (debounce window)
  assert.equal(fetchCalls.length, 1, 'Debounce must prevent immediate fetch on filter change');

  // Quickly mutate filters again before debounce timer fires
  await sleep(20);
  harness.getResult().setFilters({ search: 'query2' });
  harness.render();

  // Wait for debounce timer to fire (50ms + margin)
  await sleep(80);
  harness.render();

  assert.equal(fetchCalls.length, 2, 'Debounce should coalesce rapid filter changes into 1 fetch');
  assert.equal(fetchCalls[1].search, 'query2', 'Fetcher should receive latest search filter');
  assert.equal(harness.getResult().page, 1, 'Changing filters must automatically reset page to 1');
  console.log('  ✓ Debounce (300ms/configurable) coalesces filter edits and resets page to 1');

  harness.unmount();
}

// Test F: AbortController cancellation during fast navigation
{
  let abortedCount = 0;
  const abortableFetcher = async (params, { signal }) => {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        resolve({ data: [{ id: params.page }] });
      }, 50);

      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        abortedCount++;
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        reject(abortErr);
      });
    });
  };

  const harness = createHookHarness(usePaginatedResource, [abortableFetcher]);
  harness.render();

  // Rapidly navigate page 1 -> page 2 -> page 3
  await sleep(10);
  harness.getResult().setPage(2);
  harness.render();

  await sleep(10);
  harness.getResult().setPage(3);
  harness.render();

  await sleep(100);
  harness.render();

  assert(abortedCount >= 1, 'Previous requests must be aborted when a new request is triggered');
  assert.equal(harness.getResult().error, null, 'AbortError must not be exposed as a visible error');
  console.log('  ✓ AbortController cancels obsolete requests and silences AbortError');

  harness.unmount();
}

// Test G: keepPreviousData preserves data array during navigation
{
  const keepDataFetcher = async (params) => {
    await sleep(40);
    return {
      data: [{ id: `page-${params.page}` }],
      meta: { pagination: { page: params.page, total: 20, totalPages: 2 } },
    };
  };

  const harness = createHookHarness(usePaginatedResource, [
    keepDataFetcher,
    { keepPreviousData: true },
  ]);

  harness.render();
  await sleep(60);
  harness.render();

  assert.deepEqual(harness.getResult().data, [{ id: 'page-1' }]);

  // Navigate to page 2
  harness.getResult().setPage(2);
  harness.render();

  // Immediately after setPage(2), while fetching, data should STILL be page 1 data
  assert.deepEqual(
    harness.getResult().data,
    [{ id: 'page-1' }],
    'keepPreviousData must retain previous page items while fetching next slice'
  );

  await sleep(60);
  harness.render();
  assert.deepEqual(
    harness.getResult().data,
    [{ id: 'page-2' }],
    'data must update once new page resolves'
  );
  console.log('  ✓ keepPreviousData preserves dataset between page transitions without layout shifts');

  harness.unmount();
}

// Test H: Defensive normalization when backend returns raw array without meta envelope
{
  const rawArrayFetcher = async () => {
    return [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  };

  const harness = createHookHarness(usePaginatedResource, [rawArrayFetcher]);
  harness.render();
  await sleep(30);
  harness.render();

  const res = harness.getResult();
  assert.equal(res.data.length, 3, 'Raw array should be normalized into data');
  assert.equal(res.total, 3, 'total should fall back to data.length');
  assert.equal(res.totalPages, 1, 'totalPages should fall back to 1');
  console.log('  ✓ Fallback normalization succeeds when backend returns raw array without meta');

  harness.unmount();
}

console.log('\n=== ALL TEST SUITE 2 ASSERTIONS PASSED ===\n');
