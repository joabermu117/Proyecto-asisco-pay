// client-app/tests/empirical_m3_frontend_challenge.js
/**
 * EMPIRICAL ADVERSARIAL CHALLENGE SUITE FOR MILESTONE 3 (FRONTEND)
 * Tests:
 * 1. Pagination.jsx (Algorithms, Boundaries, DOM Rendering, Accessibility, Selectors, Click/Change Handlers)
 * 2. usePaginatedResource.js (Debounce 300ms, AbortController cancellation, Auto-reset, KeepPreviousData)
 * 3. adminApi.js (Envelope unwrapping, Abort signal propagation, 7 Page fetchers, 7 Stats fetchers, Query Builder)
 */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import assert from 'node:assert';
import { Pagination } from '../src/components/ui/Pagination.jsx';
import {
  adminApiRequest,
  adminApiRequestWithMeta,
  fetchDonationsPage,
  fetchDonationsStats,
  fetchDonorsPage,
  fetchDonorsStats,
  fetchSponsorshipsPage,
  fetchSponsorshipsStats,
  fetchCertificatesPage,
  fetchCertificatesStats,
  fetchMessagesPage,
  fetchMessagesStats,
  fetchEvidencesPage,
  fetchEvidencesStats,
  fetchInitiativesPage,
  fetchInitiativesStats,
} from '../src/features/admin/services/adminApi.js';

console.log('========================================================================');
console.log('   EMPIRICAL CHALLENGER: MILESTONE 3 FRONTEND ADVERSARIAL TEST SUITE    ');
console.log('========================================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures = [];

async function test(suite, name, fn) {
  totalTests++;
  const label = `[${suite}] ${name}`;
  try {
    const res = fn();
    if (res && typeof res.then === 'function') {
      await res;
    }
    passedTests++;
    console.log(`  ✓ [PASS] ${label}`);
  } catch (err) {
    failedTests++;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`  ✗ [FAIL] ${label} -> ${message}`);
    failures.push({ suite, name, error: message });
  }
}

// Helper to extract button elements irrespective of attribute order
function getButtonByAriaLabel(html, ariaLabel) {
  const re = new RegExp(`<button[^>]*aria-label="${ariaLabel}"[^>]*>[\\s\\S]*?<\\/button>`);
  const match = html.match(re);
  return match ? match[0] : null;
}

// ============================================================================
// SUITE 1: Pagination.jsx Component & Algorithmic Boundary Stress Testing
// ============================================================================

await test('SUITE 1: Pagination', 'total = 0 displays "Mostrando 0–0 de 0" and disables navigation buttons', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );

  // Verification of visible slice text
  assert.match(html, /Mostrando\s+<span[^>]*>0–0<\/span>\s+de\s+<span[^>]*>0<\/span>/);

  // Verification that both navigation buttons are disabled and aria-disabled
  const prevBtn = getButtonByAriaLabel(html, 'Página anterior');
  assert(prevBtn, 'Previous button must exist');
  assert(prevBtn.includes('disabled=""'), 'Previous button must have disabled attribute');
  assert(prevBtn.includes('aria-disabled="true"'), 'Previous button must have aria-disabled="true"');

  const nextBtn = getButtonByAriaLabel(html, 'Página siguiente');
  assert(nextBtn, 'Next button must exist');
  assert(nextBtn.includes('disabled=""'), 'Next button must have disabled attribute');
  assert(nextBtn.includes('aria-disabled="true"'), 'Next button must have aria-disabled="true"');
});

await test('SUITE 1: Pagination', 'totalPages = 0 or 1 sets safeTotalPages = 1 and disables nav buttons', () => {
  // Test totalPages = 0
  const html0 = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 1,
      limit: 20,
      total: 5,
      totalPages: 0,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );
  const prev0 = getButtonByAriaLabel(html0, 'Página anterior');
  const next0 = getButtonByAriaLabel(html0, 'Página siguiente');
  assert(prev0?.includes('disabled=""'), 'Prev must be disabled when totalPages=0');
  assert(next0?.includes('disabled=""'), 'Next must be disabled when totalPages=0');

  // Test totalPages = 1
  const html1 = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 1,
      limit: 20,
      total: 15,
      totalPages: 1,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );
  const prev1 = getButtonByAriaLabel(html1, 'Página anterior');
  const next1 = getButtonByAriaLabel(html1, 'Página siguiente');
  assert(prev1?.includes('disabled=""'), 'Prev must be disabled when totalPages=1');
  assert(next1?.includes('disabled=""'), 'Next must be disabled when totalPages=1');

  // Single active page 1
  const p1Btn = getButtonByAriaLabel(html1, 'Ir a la página 1');
  assert(p1Btn, 'Button 1 must exist');
  assert(p1Btn.includes('aria-current="page"'), 'Button 1 must be active');
  // No ellipsis present
  assert.doesNotMatch(html1, /ellipsis/);
});

await test('SUITE 1: Pagination', 'totalPages = 7 renders all 7 numeric buttons without ellipsis', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 4,
      limit: 10,
      total: 70,
      totalPages: 7,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );

  for (let i = 1; i <= 7; i++) {
    const btn = getButtonByAriaLabel(html, `Ir a la página ${i}`);
    assert(btn, `Button for page ${i} must exist`);
  }
  assert.doesNotMatch(html, /ellipsis/);

  // Page 4 is active
  const p4Btn = getButtonByAriaLabel(html, 'Ir a la página 4');
  assert(p4Btn?.includes('aria-current="page"'), 'Page 4 must be active');

  // Anterior and Siguiente are both enabled on page 4
  const prev = getButtonByAriaLabel(html, 'Página anterior');
  const next = getButtonByAriaLabel(html, 'Página siguiente');
  assert(!prev?.includes('disabled=""'), 'Prev must be enabled on page 4');
  assert(!next?.includes('disabled=""'), 'Next must be enabled on page 4');
});

await test('SUITE 1: Pagination', 'totalPages = 20, page = 1 renders start boundary [1, 2, 3, 4, 5, "...", 20]', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 1,
      limit: 10,
      total: 200,
      totalPages: 20,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );

  // Buttons 1..5 present
  for (let i = 1; i <= 5; i++) {
    assert(getButtonByAriaLabel(html, `Ir a la página ${i}`), `Button ${i} must exist`);
  }
  // Ellipsis present
  assert.match(html, /asisco-pagination__ellipsis/);
  // Last page 20 present
  assert(getButtonByAriaLabel(html, 'Ir a la página 20'), 'Button 20 must exist');
  // Button 6 not rendered directly
  assert.strictEqual(getButtonByAriaLabel(html, 'Ir a la página 6'), null);

  // Nav buttons: Anterior disabled, Siguiente enabled
  const prev = getButtonByAriaLabel(html, 'Página anterior');
  const next = getButtonByAriaLabel(html, 'Página siguiente');
  assert(prev?.includes('disabled=""'), 'Prev must be disabled on page 1');
  assert(!next?.includes('disabled=""'), 'Next must be enabled on page 1');
});

await test('SUITE 1: Pagination', 'totalPages = 20, page = 5 renders middle range [1, "...", 4, 5, 6, "...", 20]', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 5,
      limit: 10,
      total: 200,
      totalPages: 20,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );

  assert(getButtonByAriaLabel(html, 'Ir a la página 1'));
  assert(getButtonByAriaLabel(html, 'Ir a la página 4'));
  const p5 = getButtonByAriaLabel(html, 'Ir a la página 5');
  assert(p5?.includes('aria-current="page"'), 'Page 5 must be active');
  assert(getButtonByAriaLabel(html, 'Ir a la página 6'));
  assert(getButtonByAriaLabel(html, 'Ir a la página 20'));

  // Two ellipses present
  const ellipsisMatches = html.match(/asisco-pagination__ellipsis/g);
  assert.strictEqual(ellipsisMatches?.length, 2);

  // Nav buttons: Both enabled
  const prev = getButtonByAriaLabel(html, 'Página anterior');
  const next = getButtonByAriaLabel(html, 'Página siguiente');
  assert(!prev?.includes('disabled=""'), 'Prev must be enabled on page 5');
  assert(!next?.includes('disabled=""'), 'Next must be enabled on page 5');
});

await test('SUITE 1: Pagination', 'totalPages = 20, page = 10 renders middle range [1, "...", 9, 10, 11, "...", 20]', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 10,
      limit: 10,
      total: 200,
      totalPages: 20,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );

  assert(getButtonByAriaLabel(html, 'Ir a la página 1'));
  assert(getButtonByAriaLabel(html, 'Ir a la página 9'));
  const p10 = getButtonByAriaLabel(html, 'Ir a la página 10');
  assert(p10?.includes('aria-current="page"'), 'Page 10 must be active');
  assert(getButtonByAriaLabel(html, 'Ir a la página 11'));
  assert(getButtonByAriaLabel(html, 'Ir a la página 20'));

  const ellipsisMatches = html.match(/asisco-pagination__ellipsis/g);
  assert.strictEqual(ellipsisMatches?.length, 2);
});

await test('SUITE 1: Pagination', 'totalPages = 20, page = 20 renders end boundary [1, "...", 16, 17, 18, 19, 20]', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 20,
      limit: 10,
      total: 200,
      totalPages: 20,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );

  assert(getButtonByAriaLabel(html, 'Ir a la página 1'));
  assert.match(html, /asisco-pagination__ellipsis/);
  for (let i = 16; i <= 20; i++) {
    assert(getButtonByAriaLabel(html, `Ir a la página ${i}`));
  }
  const p20 = getButtonByAriaLabel(html, 'Ir a la página 20');
  assert(p20?.includes('aria-current="page"'), 'Page 20 must be active');

  // Siguiente disabled on page 20, Anterior enabled
  const prev = getButtonByAriaLabel(html, 'Página anterior');
  const next = getButtonByAriaLabel(html, 'Página siguiente');
  assert(!prev?.includes('disabled=""'), 'Prev must be enabled on page 20');
  assert(next?.includes('disabled=""'), 'Next must be disabled on page 20');
});

await test('SUITE 1: Pagination', 'out-of-bounds page requests (page < 1 or page > totalPages) clamp safely', () => {
  // page < 1 (e.g. -5)
  const htmlLow = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: -5,
      limit: 20,
      total: 100,
      totalPages: 5,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );
  const p1 = getButtonByAriaLabel(htmlLow, 'Ir a la página 1');
  assert(p1?.includes('aria-current="page"'), 'Should clamp -5 to page 1');
  assert.match(htmlLow, /Mostrando <span[^>]*>1–20<\/span> de/);

  // page > totalPages (e.g. 99)
  const htmlHigh = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 99,
      limit: 20,
      total: 100,
      totalPages: 5,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );
  const p5 = getButtonByAriaLabel(htmlHigh, 'Ir a la página 5');
  assert(p5?.includes('aria-current="page"'), 'Should clamp 99 to page 5');
  assert.match(htmlHigh, /Mostrando <span[^>]*>81–100<\/span> de/);

  // non-numeric page ('invalid')
  const htmlInvalid = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 'invalid',
      limit: 20,
      total: 50,
      totalPages: 3,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );
  const pInv = getButtonByAriaLabel(htmlInvalid, 'Ir a la página 1');
  assert(pInv?.includes('aria-current="page"'), 'Should clamp invalid string to page 1');
});

await test('SUITE 1: Pagination', 'page size selector renders options [10, 20, 50] with correct selected value', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 1,
      limit: 50,
      total: 150,
      totalPages: 3,
      pageSizeOptions: [10, 20, 50],
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );

  assert.match(html, /<select[^>]*aria-label="Elementos por página"/);
  assert.match(html, /<option value="10">10<\/option>/);
  assert.match(html, /<option value="20">20<\/option>/);
  assert.match(html, /<option value="50" selected="">50<\/option>/);
});

await test('SUITE 1: Pagination', 'direct click and limit change handler logic validation', () => {
  let changedPage = null;
  let changedLimit = null;

  const clientInternals =
    React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ||
    React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

  const prevDispatcher = clientInternals ? clientInternals.H : null;
  if (clientInternals) {
    clientInternals.H = { useId: () => ':test-id:' };
  }

  let element;
  try {
    element = Pagination({
      page: 2,
      limit: 20,
      total: 100,
      totalPages: 5,
      onPageChange: (p) => { changedPage = p; },
      onLimitChange: (l) => { changedLimit = l; },
    });
  } finally {
    if (clientInternals) {
      clientInternals.H = prevDispatcher;
    }
  }

  // Extract handlers from returned React element tree
  const controlsDiv = element.props.children[1];
  const prevBtn = controlsDiv.props.children[0];
  const pagesList = controlsDiv.props.children[1];
  const nextBtn = controlsDiv.props.children[2];
  const pageSizeDiv = element.props.children[2];
  const selectElem = pageSizeDiv.props.children[1];

  // Test Anterior click: should go from page 2 to page 1
  prevBtn.props.onClick();
  assert.strictEqual(changedPage, 1);

  // Test Siguiente click: should go from page 2 to page 3
  nextBtn.props.onClick();
  assert.strictEqual(changedPage, 3);

  // Test click on current page (page 2): should NOT call onPageChange
  changedPage = null;
  const page2Item = pagesList.props.children[1]; // item for page 2
  page2Item.props.children.props.onClick();
  assert.strictEqual(changedPage, null, 'Clicking active page must not trigger callback');

  // Test click on ellipsis: does not call onPageChange
  const elementWithEllipsis = (() => {
    if (clientInternals) clientInternals.H = { useId: () => ':test-id:' };
    try {
      return Pagination({
        page: 1,
        limit: 10,
        total: 200,
        totalPages: 20,
        onPageChange: (p) => { changedPage = p; },
      });
    } finally {
      if (clientInternals) clientInternals.H = prevDispatcher;
    }
  })();
  const ellipsisItem = elementWithEllipsis.props.children[1].props.children[1].props.children[5];
  // Ellipsis item has span without onClick
  assert.strictEqual(ellipsisItem.props.children.props.onClick, undefined);

  // Test limit change to 50
  selectElem.props.onChange({ target: { value: '50' } });
  assert.strictEqual(changedLimit, 50);

  // Test invalid limit change: ignored
  changedLimit = null;
  selectElem.props.onChange({ target: { value: '-10' } });
  assert.strictEqual(changedLimit, null);
  selectElem.props.onChange({ target: { value: 'invalid' } });
  assert.strictEqual(changedLimit, null);
});

await test('SUITE 1: Pagination', 'WCAG accessibility attributes comply with standards', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 1,
      limit: 20,
      total: 100,
      totalPages: 5,
      onPageChange: () => {},
      onLimitChange: () => {},
    })
  );

  // Landmark nav
  assert.match(html, /<nav[^>]*aria-label="Paginación"[^>]*role="navigation"/);
  // Live region for item count
  assert.match(html, /<div class="asisco-pagination__info" aria-live="polite"/);
  // Unordered list with role list
  assert.match(html, /<ul class="asisco-pagination__pages" role="list"/);
  // Icons hidden from screen readers
  assert.match(html, /<svg[^>]*aria-hidden="true"/);
});

// ============================================================================
// SUITE 2: usePaginatedResource.js Concurrency, Debounce & Lifecycle Testing
// ============================================================================

/**
 * Lightweight Hook Test Harness that models React component rendering lifecycle:
 * wires React's internal dispatcher to execute hooks sequentially and handles async effects.
 */
function createHookHarness(hookFn) {
  let stateSlots = [];
  let refSlots = [];
  let effectSlots = [];
  let memoSlots = [];
  let callbackSlots = [];
  let isMounted = false;

  let stateIdx = 0;
  let refIdx = 0;
  let effectIdx = 0;
  let memoIdx = 0;
  let callbackIdx = 0;

  let hookResult = null;
  let currentArgs = [];

  const ReactMock = {
    useState(initialValue) {
      const idx = stateIdx++;
      if (stateSlots.length <= idx) {
        const val = typeof initialValue === 'function' ? initialValue() : initialValue;
        stateSlots.push(val);
      }
      const setState = (nextVal) => {
        const current = stateSlots[idx];
        const resolved = typeof nextVal === 'function' ? nextVal(current) : nextVal;
        if (!Object.is(current, resolved)) {
          stateSlots[idx] = resolved;
          scheduleRender();
        }
      };
      return [stateSlots[idx], setState];
    },

    useRef(initialValue) {
      const idx = refIdx++;
      if (refSlots.length <= idx) {
        refSlots.push({ current: initialValue });
      }
      return refSlots[idx];
    },

    useEffect(effect, deps) {
      const idx = effectIdx++;
      const prev = effectSlots[idx];
      let hasChanged = true;
      if (prev && deps && prev.deps) {
        hasChanged = deps.some((d, i) => !Object.is(d, prev.deps[i]));
      } else if (prev && !deps) {
        hasChanged = true;
      }
      effectSlots[idx] = { effect, deps, hasChanged, cleanup: prev?.cleanup };
    },

    useCallback(fn, deps) {
      const idx = callbackIdx++;
      const prev = callbackSlots[idx];
      if (prev && deps && prev.deps && deps.every((d, i) => Object.is(d, prev.deps[i]))) {
        return prev.fn;
      }
      callbackSlots[idx] = { fn, deps };
      return fn;
    },

    useMemo(fn, deps) {
      const idx = memoIdx++;
      const prev = memoSlots[idx];
      if (prev && deps && prev.deps && deps.every((d, i) => Object.is(d, prev.deps[i]))) {
        return prev.value;
      }
      const value = fn();
      memoSlots[idx] = { value, deps };
      return value;
    },
  };

  let scheduled = false;
  function scheduleRender() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      if (isMounted) {
        render();
      }
    });
  }

  function render() {
    stateIdx = 0;
    refIdx = 0;
    effectIdx = 0;
    memoIdx = 0;
    callbackIdx = 0;

    // Connect to React 19 Client Internals Dispatcher
    const clientInternals =
      React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ||
      React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

    const prevDispatcher = clientInternals ? clientInternals.H : null;
    if (clientInternals) {
      clientInternals.H = ReactMock;
    }

    try {
      hookResult = hookFn(...currentArgs);
    } finally {
      if (clientInternals) {
        clientInternals.H = prevDispatcher;
      }
    }

    // Flush active effects whose deps changed
    for (let i = 0; i < effectSlots.length; i++) {
      const slot = effectSlots[i];
      if (slot && slot.hasChanged) {
        if (typeof slot.cleanup === 'function') {
          slot.cleanup();
        }
        slot.cleanup = slot.effect();
        slot.hasChanged = false;
      }
    }

    return hookResult;
  }

  return {
    mount(...args) {
      isMounted = true;
      currentArgs = args;
      return render();
    },
    update(...args) {
      currentArgs = args;
      return render();
    },
    unmount() {
      isMounted = false;
      for (let i = 0; i < effectSlots.length; i++) {
        const slot = effectSlots[i];
        if (slot && typeof slot.cleanup === 'function') {
          slot.cleanup();
        }
      }
    },
    getResult() {
      return hookResult;
    },
    async waitForNextUpdate(ms = 20) {
      await new Promise((r) => setTimeout(r, ms));
      if (scheduled) {
        render();
      }
    },
  };
}

const { usePaginatedResource } = await import('../src/features/admin/hooks/usePaginatedResource.js');

await test('SUITE 2: usePaginatedResource', 'initial state matches contracts', () => {
  const fetchMock = async () => ({
    data: [{ id: 1, nombre: 'Test' }],
    meta: { pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false } },
  });

  const harness = createHookHarness(usePaginatedResource);
  const result = harness.mount(fetchMock, { initialPage: 1, initialLimit: 20 });

  assert.strictEqual(result.page, 1);
  assert.strictEqual(result.limit, 20);
  assert.strictEqual(result.isLoading, true);
  assert.deepStrictEqual(result.filters, {});
  harness.unmount();
});

await test('SUITE 2: usePaginatedResource', 'debounce logic: rapid keystrokes trigger only 1 fetch after 300ms', async () => {
  const fetchCalls = [];
  const fetchMock = async (params) => {
    fetchCalls.push({ search: params.search, page: params.page });
    return {
      data: [{ id: 1, name: `Result for ${params.search}` }],
      meta: { pagination: { page: params.page, limit: 20, total: 1, totalPages: 1 } },
    };
  };

  const harness = createHookHarness(usePaginatedResource);
  harness.mount(fetchMock, { debounceMs: 100 }); // Fast 100ms interval for deterministic verification

  await harness.waitForNextUpdate(10);
  assert.strictEqual(fetchCalls.length, 1); // Initial mount query

  // Simulate 4 rapid keystrokes (< 100ms intervals)
  harness.getResult().setSearch('r');
  await harness.waitForNextUpdate(20);
  harness.getResult().setSearch('re');
  await harness.waitForNextUpdate(20);
  harness.getResult().setSearch('rec');
  await harness.waitForNextUpdate(20);
  harness.getResult().setSearch('recaudo');

  // Keystrokes in flight: still only the initial fetch has executed
  assert.strictEqual(fetchCalls.length, 1);

  // Wait past the debounce interval (100ms)
  await harness.waitForNextUpdate(130);

  // Exactly ONE new fetch executes with the final debounced query
  assert.strictEqual(fetchCalls.length, 2);
  assert.strictEqual(fetchCalls[1].search, 'recaudo');

  harness.unmount();
});

await test('SUITE 2: usePaginatedResource', 'AbortController cancellation on rapid page switching', async () => {
  const abortedSignals = [];
  const completedPages = [];

  const fetchMock = async (params, options) => {
    const signal = options?.signal || params?.signal;
    if (signal) {
      signal.addEventListener('abort', () => {
        abortedSignals.push(params.page);
      });
    }

    // Simulate network delay
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, 80);
      signal?.addEventListener('abort', () => {
        clearTimeout(t);
        const err = new Error('Request aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

    completedPages.push(params.page);
    return {
      data: [{ id: params.page, label: `Page ${params.page}` }],
      meta: { pagination: { page: params.page, limit: 20, total: 100, totalPages: 5 } },
    };
  };

  const harness = createHookHarness(usePaginatedResource);
  harness.mount(fetchMock, { initialPage: 1 });

  // Rapidly switch from page 1 -> 2 -> 3
  await harness.waitForNextUpdate(10);
  harness.getResult().setPage(2);
  await harness.waitForNextUpdate(10);
  harness.getResult().setPage(3);

  // Check that earlier page requests were aborted
  assert(abortedSignals.includes(1) || abortedSignals.includes(2), 'Earlier page requests must be aborted');

  // Wait for page 3 to finish
  await harness.waitForNextUpdate(150);

  // Error state should remain null because AbortError is explicitly suppressed
  assert.strictEqual(harness.getResult().error, null);

  // Final page state must be page 3
  assert.strictEqual(harness.getResult().page, 3);

  harness.unmount();
});

await test('SUITE 2: usePaginatedResource', 'auto-reset: changing filters or limit resets page to 1', async () => {
  const fetchMock = async (params) => ({
    data: [{ id: params.page }],
    meta: { pagination: { page: params.page, limit: params.limit, total: 100, totalPages: 5 } },
  });

  const harness = createHookHarness(usePaginatedResource);
  harness.mount(fetchMock, { debounceMs: 50 });

  // Advance to page 4
  harness.getResult().setPage(4);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 4);

  // Change search filter -> should reset page to 1
  harness.getResult().setSearch('filtro_nuevo');
  await harness.waitForNextUpdate(80); // Wait for debounce (50ms)
  assert.strictEqual(harness.getResult().page, 1);

  // Advance to page 3
  harness.getResult().setPage(3);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 3);

  // Change limit -> should immediately reset page to 1
  harness.getResult().setLimit(50);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 1);
  assert.strictEqual(harness.getResult().limit, 50);

  harness.unmount();
});

await test('SUITE 2: usePaginatedResource', 'setPage out-of-bounds inputs clamp safely to 1', async () => {
  const fetchMock = async (params) => ({
    data: [],
    meta: { pagination: { page: params.page, limit: 20, total: 0, totalPages: 1 } },
  });

  const harness = createHookHarness(usePaginatedResource);
  harness.mount(fetchMock);

  // Negative page
  harness.getResult().setPage(-10);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 1);

  // Zero page
  harness.getResult().setPage(0);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 1);

  // String NaN
  harness.getResult().setPage('not-a-number');
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 1);

  harness.unmount();
});

await test('SUITE 2: usePaginatedResource', 'keepPreviousData preserves previous dataset while fetching next page', async () => {
  let resolvePage2;
  const fetchMock = async (params) => {
    if (params.page === 2) {
      await new Promise((r) => { resolvePage2 = r; });
    }
    return {
      data: [{ id: params.page, item: `Item from page ${params.page}` }],
      meta: { pagination: { page: params.page, limit: 20, total: 40, totalPages: 2 } },
    };
  };

  const harness = createHookHarness(usePaginatedResource);
  harness.mount(fetchMock, { keepPreviousData: true });

  await harness.waitForNextUpdate(10);
  assert.deepStrictEqual(harness.getResult().data, [{ id: 1, item: 'Item from page 1' }]);

  // Navigate to page 2
  harness.getResult().setPage(2);
  await harness.waitForNextUpdate(10);

  // While page 2 is in-flight:
  assert.strictEqual(harness.getResult().isFetching, true);
  // Crucial: data is NOT wiped or replaced with empty array
  assert.deepStrictEqual(harness.getResult().data, [{ id: 1, item: 'Item from page 1' }]);

  // Resolve page 2
  resolvePage2();
  await harness.waitForNextUpdate(10);

  // Data updated to page 2
  assert.deepStrictEqual(harness.getResult().data, [{ id: 2, item: 'Item from page 2' }]);
  assert.strictEqual(harness.getResult().isFetching, false);

  harness.unmount();
});

// ============================================================================
// SUITE 3: adminApi.js API Envelope, Fetchers & Query String Stress Testing
// ============================================================================

await test('SUITE 3: adminApi', 'adminApiRequestWithMeta unwraps backend payload and returns { data, meta }', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      return new Response(
        JSON.stringify({
          success: true,
          data: [{ id: 'don-1', monto: 50000 }],
          meta: {
            timestamp: '2026-11-10T00:00:00Z',
            pagination: {
              page: 1,
              limit: 20,
              total: 1,
              totalPages: 1,
              hasNext: false,
              hasPrev: false,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await adminApiRequestWithMeta('/donations?page=1&limit=20');
    assert.deepStrictEqual(res.data, [{ id: 'don-1', monto: 50000 }]);
    assert.strictEqual(res.meta?.pagination?.total, 1);
    assert.strictEqual(res.meta?.pagination?.page, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test('SUITE 3: adminApi', 'adminApiRequest returns unwrapped data (backward compatibility)', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          success: true,
          data: [{ id: 'don-1' }, { id: 'don-2' }],
          meta: { pagination: { total: 2 } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const data = await adminApiRequest('/donations');
    assert.strictEqual(Array.isArray(data), true);
    assert.strictEqual(data.length, 2);
    assert.strictEqual(data.meta, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test('SUITE 3: adminApi', 'handles legacy backend payload without meta returning { data, meta: null }', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          success: true,
          data: [{ id: 'legacy-1' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await adminApiRequestWithMeta('/donations');
    assert.deepStrictEqual(res.data, [{ id: 'legacy-1' }]);
    assert.strictEqual(res.meta, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test('SUITE 3: adminApi', 'throws detailed error on HTTP error or success: false', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            message: 'Validation failed',
            details: [{ message: 'El campo monto es obligatorio' }],
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    };

    await assert.rejects(
      async () => {
        await adminApiRequestWithMeta('/donations');
      },
      (err) => {
        assert.strictEqual(err.status, 400);
        assert.match(err.message, /El campo monto es obligatorio/);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test('SUITE 3: adminApi', 'AbortError propagation: does not retry fallback URL when request is cancelled', async () => {
  const originalFetch = globalThis.fetch;
  let fetchAttempts = 0;

  try {
    globalThis.fetch = async (url, options) => {
      fetchAttempts++;
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    };

    const controller = new AbortController();
    controller.abort();

    await assert.rejects(
      async () => {
        await adminApiRequestWithMeta('/donations', { signal: controller.signal });
      },
      (err) => {
        assert.strictEqual(err.name, 'AbortError');
        return true;
      }
    );

    // Verifies that performRequest immediately threw without attempting fallback
    assert.strictEqual(fetchAttempts, 1, 'Cancelled request must not trigger fallback retry');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test('SUITE 3: adminApi', 'all 7 page fetchers invoke expected endpoints with query strings and signals', async () => {
  const originalFetch = globalThis.fetch;
  const captured = [];

  try {
    globalThis.fetch = async (url, options) => {
      captured.push({ url, signal: options?.signal });
      return new Response(
        JSON.stringify({ success: true, data: [], meta: { pagination: {} } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const testSignal = new AbortController().signal;

    await fetchDonationsPage({ page: 1, limit: 10, tipo: 'MONETARIA', signal: testSignal });
    await fetchDonorsPage({ page: 2, limit: 20, search: 'Carlos' }, { signal: testSignal });
    await fetchSponsorshipsPage({ page: 1, limit: 10, estado: 'ACTIVA' });
    await fetchCertificatesPage({ page: 3, limit: 50, deduplicar: true });
    await fetchMessagesPage({ page: 1, limit: 20, canal: 'WEB' });
    await fetchEvidencesPage({ page: 1, limit: 10, search: 'entrega' });
    await fetchInitiativesPage({ page: 2, limit: 10, estado: 'ACTIVA' });

    assert.strictEqual(captured.length, 7);

    // 1. Donations
    assert.match(captured[0].url, /\/donations\?page=1&limit=10&tipo=MONETARIA/);
    assert.strictEqual(captured[0].signal, testSignal);
    // Ensure signal was NOT serialized in query string
    assert.doesNotMatch(captured[0].url, /signal=/);

    // 2. Donors
    assert.match(captured[1].url, /\/donors\?page=2&limit=20&search=Carlos/);
    assert.strictEqual(captured[1].signal, testSignal);

    // 3. Sponsorships
    assert.match(captured[2].url, /\/sponsorships\?page=1&limit=10&estado=ACTIVA/);

    // 4. Certificates
    assert.match(captured[3].url, /\/certificates\?page=3&limit=50&deduplicar=true/);

    // 5. Messages (routes to /contributor-messages)
    assert.match(captured[4].url, /\/contributor-messages\?page=1&limit=20&canal=WEB/);

    // 6. Evidences
    assert.match(captured[5].url, /\/evidences\?page=1&limit=10&search=entrega/);

    // 7. Initiatives
    assert.match(captured[6].url, /\/initiatives\?page=2&limit=10&estado=ACTIVA/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test('SUITE 3: adminApi', 'all 7 stats fetchers invoke /stats endpoints before /:id routes', async () => {
  const originalFetch = globalThis.fetch;
  const capturedUrls = [];

  try {
    globalThis.fetch = async (url) => {
      capturedUrls.push(url);
      return new Response(
        JSON.stringify({ success: true, data: { total: 42, metrics: {} } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    await fetchDonationsStats({ tipo: 'MONETARIA' });
    await fetchDonorsStats({ search: 'Empresa' });
    await fetchSponsorshipsStats({ estado: 'ACTIVA' });
    await fetchCertificatesStats({ year: '2026' });
    await fetchMessagesStats({ canal: 'EMAIL' });
    await fetchEvidencesStats({ tag: 'ESCUELA' });
    await fetchInitiativesStats({ estado: 'ACTIVA' });

    assert.strictEqual(capturedUrls.length, 7);

    assert.match(capturedUrls[0], /\/donations\/stats\?tipo=MONETARIA/);
    assert.match(capturedUrls[1], /\/donors\/stats\?search=Empresa/);
    assert.match(capturedUrls[2], /\/sponsorships\/stats\?estado=ACTIVA/);
    assert.match(capturedUrls[3], /\/certificates\/stats\?year=2026/);
    assert.match(capturedUrls[4], /\/contributor-messages\/stats\?canal=EMAIL/);
    assert.match(capturedUrls[5], /\/evidences\/stats\?tag=ESCUELA/);
    assert.match(capturedUrls[6], /\/initiatives\/stats\?estado=ACTIVA/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// ============================================================================
// FINAL SUMMARY & VERDICT
// ============================================================================

console.log('\n========================================================================');
console.log('                          FINAL TEST SUMMARY                            ');
console.log('========================================================================');
console.log(`Total Executed: ${totalTests}`);
console.log(`Passed:         ${passedTests}`);
console.log(`Failed:         ${failedTests}`);

if (failures.length > 0) {
  console.log('\nFAILURES DETAIL:');
  failures.forEach((f, i) => {
    console.log(`  ${i + 1}. [${f.suite}] ${f.name} -> ${f.error}`);
  });
  process.exit(1);
} else {
  console.log('\nVerdict: ALL EMPIRICAL CHALLENGES PASSED SUCCESSFULLY (0 FAILURES)');
  process.exit(0);
}
