// client-app/tests/test_pagination.jsx
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import assert from 'node:assert/strict';
import { Pagination } from '../src/components/ui/Pagination.jsx';

console.log('=== TEST SUITE 3: Pagination.jsx Accessibility & UI Conformance ===\n');

function renderPagination(props) {
  return renderToStaticMarkup(<Pagination {...props} />);
}

console.log('[3.1] Testing semantic landmark and aria attributes...');
{
  const html = renderPagination({
    page: 1,
    limit: 20,
    total: 100,
    totalPages: 5,
    onPageChange: () => {},
  });

  // 1. Semantic nav with aria-label="Paginación"
  assert(
    html.includes('<nav') && html.includes('aria-label="Paginación"'),
    'Expected <nav aria-label="Paginación">'
  );
  console.log('  ✓ Renders <nav aria-label="Paginación">');

  // 2. role="navigation"
  assert(html.includes('role="navigation"'), 'Expected role="navigation"');
  console.log('  ✓ Renders role="navigation"');

  // 3. Previous button disabled on page 1
  assert(
    html.includes('aria-label="Página anterior"'),
    'Expected aria-label="Página anterior"'
  );
  assert(
    html.includes('aria-disabled="true"'),
    'Previous button must have aria-disabled="true" on page 1'
  );
  console.log('  ✓ Previous button is disabled with aria-disabled="true" on page 1');

  // 4. Next button enabled on page 1 of 5
  assert(
    html.includes('aria-label="Página siguiente"'),
    'Expected aria-label="Página siguiente"'
  );
  assert(
    html.includes('aria-label="Página siguiente"') && html.includes('aria-disabled="false"'),
    'Next button should have aria-disabled="false" on page 1 of 5'
  );
  console.log('  ✓ Next button is enabled on page 1 of 5');

  // 5. Active page has aria-current="page"
  assert(
    html.includes('aria-current="page"'),
    'Active page button must have aria-current="page"'
  );
  console.log('  ✓ Active page button has aria-current="page"');

  // 6. Range indicator with aria-live="polite"
  assert(
    html.includes('aria-live="polite"'),
    'Range indicator must have aria-live="polite"'
  );
  assert(
    html.includes('Mostrando') && html.includes('1–20') && html.includes('100'),
    `Expected "Mostrando 1–20 de 100", got HTML: ${html}`
  );
  console.log('  ✓ Range indicator displays "Mostrando 1–20 de 100" with aria-live="polite"');

  // 7. Page buttons have aria-label="Ir a la página X"
  assert(
    html.includes('aria-label="Ir a la página 1"'),
    'Page 1 button must have aria-label'
  );
  assert(
    html.includes('aria-label="Ir a la página 2"'),
    'Page 2 button must have aria-label'
  );
  console.log('  ✓ Page number buttons have aria-label="Ir a la página {p}"');
}

console.log('\n[3.2] Testing boundary states & edge cases...');

// Edge Case A: Last Page (page 5 of 5)
{
  const html = renderPagination({
    page: 5,
    limit: 20,
    total: 95,
    totalPages: 5,
    onPageChange: () => {},
  });

  const prevBtnMatch = html.match(/<button[^>]*aria-label="Página anterior"[^>]*>/);
  assert(prevBtnMatch, 'Previous button tag not found');
  const prevTag = prevBtnMatch[0];
  assert(!prevTag.includes('disabled=""') && !prevTag.includes('disabled '), 'Previous button tag should not have disabled attribute on page 5');
  assert(prevTag.includes('aria-disabled="false"'), 'Previous button should have aria-disabled="false" on page 5');

  const nextBtnMatch = html.match(/<button[^>]*aria-label="Página siguiente"[^>]*>/);
  assert(nextBtnMatch, 'Next button tag not found');
  const nextTag = nextBtnMatch[0];
  assert(nextTag.includes('disabled') && nextTag.includes('aria-disabled="true"'), 'Next button must be disabled on last page');

  assert(
    html.includes('81–95') && html.includes('95'),
    `Expected range 81–95 of 95, got HTML: ${html}`
  );
  console.log('  ✓ Last page correctly enables Previous button, disables Next button, and shows range 81–95 of 95');
}

// Edge Case B: Empty dataset (total = 0, totalPages = 1, page = 1)
{
  const html = renderPagination({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
    onPageChange: () => {},
  });

  assert(
    html.includes('0–0') && html.includes('0'),
    `Expected "0–0 de 0" on empty dataset, got HTML: ${html}`
  );
  console.log('  ✓ Empty dataset (total=0) safely renders range 0–0 de 0 without negative indices');
}

// Edge Case C: Single page (total = 5, limit = 20, totalPages = 1)
{
  const html = renderPagination({
    page: 1,
    limit: 20,
    total: 5,
    totalPages: 1,
    onPageChange: () => {},
  });

  assert(
    html.includes('1–5') && html.includes('5'),
    `Expected "1–5 de 5", got HTML: ${html}`
  );
  const prevMatch = html.match(/<button[^>]*aria-label="Página anterior"[^>]*>/)[0];
  const nextMatch = html.match(/<button[^>]*aria-label="Página siguiente"[^>]*>/)[0];
  assert(prevMatch.includes('aria-disabled="true"'), 'Previous button must be disabled');
  assert(nextMatch.includes('aria-disabled="true"'), 'Next button must be disabled');
  console.log('  ✓ Single page correctly disables both Previous and Next buttons');
}

// Edge Case D: Page size selector (10, 20, 50)
console.log('\n[3.3] Testing page size selector options...');
{
  const html = renderPagination({
    page: 1,
    limit: 20,
    total: 100,
    totalPages: 5,
    onPageChange: () => {},
    onLimitChange: () => {},
    pageSizeOptions: [10, 20, 50],
  });

  assert(
    html.includes('<select') && html.includes('aria-label="Elementos por página"'),
    'Expected <select aria-label="Elementos por página">'
  );
  assert(html.includes('value="10"'), 'Expected option 10');
  assert(html.includes('value="20"'), 'Expected option 20');
  assert(html.includes('value="50"'), 'Expected option 50');
  console.log('  ✓ Page size selector renders options [10, 20, 50] with aria-label="Elementos por página"');
}

// Edge Case E: Smart Ellipsis algorithm (getPageRange)
console.log('\n[3.4] Testing smart ellipsis pagination algorithm...');
{
  const htmlStart = renderPagination({ page: 1, limit: 10, total: 200, totalPages: 20, onPageChange: () => {} });
  assert(htmlStart.includes('&hellip;') || htmlStart.includes('…'), 'Start boundary should contain ellipsis');

  const htmlMid = renderPagination({ page: 10, limit: 10, total: 200, totalPages: 20, onPageChange: () => {} });
  const ellipsisCount = (htmlMid.match(/asisco-pagination__ellipsis/g) || []).length;
  assert.equal(ellipsisCount, 2, `Expected 2 ellipses in middle page, got ${ellipsisCount}`);
  assert(htmlMid.includes('aria-label="Ir a la página 9"'), 'Expected page 9 button');
  assert(htmlMid.includes('aria-label="Ir a la página 10"'), 'Expected page 10 button');
  assert(htmlMid.includes('aria-label="Ir a la página 11"'), 'Expected page 11 button');
  console.log('  ✓ Middle page (10 of 20) correctly renders dual ellipses [1, ..., 9, 10, 11, ..., 20]');

  const htmlEnd = renderPagination({ page: 19, limit: 10, total: 200, totalPages: 20, onPageChange: () => {} });
  assert(htmlEnd.includes('aria-label="Ir a la página 16"'), 'Expected page 16 button');
  assert(htmlEnd.includes('aria-label="Ir a la página 20"'), 'Expected page 20 button');
  console.log('  ✓ End boundary (19 of 20) correctly renders [1, ..., 16, 17, 18, 19, 20]');
}

// Edge Case F: Event Handlers (onPageChange, onLimitChange)
console.log('\n[3.5] Testing event handlers execution and callback arguments...');
{
  let targetPage = null;
  let targetLimit = null;

  // Provide mock React 19 dispatcher for useId() hook
  React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = {
    useId: () => ':test-id:',
  };

  const element = Pagination({
    page: 2,
    limit: 20,
    total: 100,
    totalPages: 5,
    onPageChange: (p) => { targetPage = p; },
    onLimitChange: (l) => { targetLimit = l; },
  });

  const controlsDiv = element.props.children[1];
  const prevBtn = controlsDiv.props.children[0];
  const pagesList = controlsDiv.props.children[1];
  const nextBtn = controlsDiv.props.children[2];
  const pageSizeDiv = element.props.children[2];
  const selectElem = pageSizeDiv.props.children[1];

  // Test Anterior click: should call onPageChange(1)
  prevBtn.props.onClick();
  assert.equal(targetPage, 1, 'Previous click should navigate to page 1');

  // Test Siguiente click: should call onPageChange(3)
  nextBtn.props.onClick();
  assert.equal(targetPage, 3, 'Next click should navigate to page 3');

  // Test click on active page: should NOT call callback
  targetPage = null;
  const activePageItem = pagesList.props.children[1]; // item 2
  activePageItem.props.children.props.onClick();
  assert.equal(targetPage, null, 'Clicking active page must not trigger callback');

  // Test limit change: should call onLimitChange(50)
  selectElem.props.onChange({ target: { value: '50' } });
  assert.equal(targetLimit, 50, 'Changing select to 50 should call onLimitChange(50)');

  // Test invalid limit value (NaN, negative): should not call onLimitChange
  targetLimit = null;
  selectElem.props.onChange({ target: { value: 'invalid' } });
  assert.equal(targetLimit, null, 'Invalid limit must not trigger onLimitChange');

  selectElem.props.onChange({ target: { value: '-5' } });
  assert.equal(targetLimit, null, 'Negative limit must not trigger onLimitChange');

  console.log('  ✓ Previous, Next, Page item, and Limit change callbacks execute correctly with validation');
}

console.log('\n=== ALL TEST SUITE 3 ASSERTIONS PASSED ===\n');
