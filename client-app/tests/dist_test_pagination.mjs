// tests/test_pagination.jsx
import React2 from "react";
import { renderToStaticMarkup } from "react-dom/server";
import assert from "node:assert/strict";

// src/components/ui/Pagination.jsx
import React, { useId } from "react";
function getPageRange(page, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (page <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }
  if (page >= totalPages - 3) {
    return [
      1,
      "...",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages
    ];
  }
  return [1, "...", page - 1, page, page + 1, "...", totalPages];
}
function Pagination({
  page = 1,
  limit = 20,
  total = 0,
  totalPages = 1,
  onPageChange,
  onLimitChange,
  pageSizeOptions = [10, 20, 50],
  className = ""
}) {
  const selectId = useId();
  const safePage = Math.max(1, Math.min(Number(page) || 1, Math.max(1, Number(totalPages) || 1)));
  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeLimit = Math.max(1, Number(limit) || 20);
  const start = safeTotal === 0 ? 0 : (safePage - 1) * safeLimit + 1;
  const end = safeTotal === 0 ? 0 : Math.min(safePage * safeLimit, safeTotal);
  const pages = getPageRange(safePage, safeTotalPages);
  const handlePageClick = (p) => {
    if (typeof p !== "number") return;
    if (p < 1 || p > safeTotalPages || p === safePage) return;
    onPageChange?.(p);
  };
  const handleLimitChange = (e) => {
    const newLimit = Number(e.target.value);
    if (!isNaN(newLimit) && newLimit > 0) {
      onLimitChange?.(newLimit);
    }
  };
  return /* @__PURE__ */ React.createElement(
    "nav",
    {
      className: `asisco-pagination ${className}`.trim(),
      "aria-label": "Paginaci\xF3n",
      role: "navigation"
    },
    /* @__PURE__ */ React.createElement("div", { className: "asisco-pagination__info", "aria-live": "polite" }, "Mostrando ", /* @__PURE__ */ React.createElement("span", { className: "asisco-pagination__range" }, start, "\u2013", end), " de", " ", /* @__PURE__ */ React.createElement("span", { className: "asisco-pagination__total" }, safeTotal.toLocaleString("es-CO"))),
    /* @__PURE__ */ React.createElement("div", { className: "asisco-pagination__controls" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: "asisco-pagination__btn asisco-pagination__btn--nav",
        onClick: () => handlePageClick(safePage - 1),
        disabled: safePage <= 1,
        "aria-label": "P\xE1gina anterior",
        "aria-disabled": safePage <= 1
      },
      /* @__PURE__ */ React.createElement(
        "svg",
        {
          className: "asisco-pagination__icon",
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true"
        },
        /* @__PURE__ */ React.createElement("polyline", { points: "15 18 9 12 15 6" })
      ),
      /* @__PURE__ */ React.createElement("span", { className: "asisco-pagination__btn-text" }, "Anterior")
    ), /* @__PURE__ */ React.createElement("ul", { className: "asisco-pagination__pages", role: "list" }, pages.map((item, index) => {
      if (item === "...") {
        return /* @__PURE__ */ React.createElement("li", { key: `ellipsis-${index}`, className: "asisco-pagination__item", role: "presentation" }, /* @__PURE__ */ React.createElement("span", { className: "asisco-pagination__ellipsis", "aria-hidden": "true" }, "\u2026"));
      }
      const isCurrent = item === safePage;
      return /* @__PURE__ */ React.createElement("li", { key: `page-${item}`, className: "asisco-pagination__item", role: "presentation" }, /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          className: `asisco-pagination__btn asisco-pagination__btn--page ${isCurrent ? "asisco-pagination__btn--active" : ""}`,
          onClick: () => handlePageClick(item),
          "aria-label": `Ir a la p\xE1gina ${item}`,
          "aria-current": isCurrent ? "page" : void 0
        },
        item
      ));
    })), /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: "asisco-pagination__btn asisco-pagination__btn--nav",
        onClick: () => handlePageClick(safePage + 1),
        disabled: safePage >= safeTotalPages,
        "aria-label": "P\xE1gina siguiente",
        "aria-disabled": safePage >= safeTotalPages
      },
      /* @__PURE__ */ React.createElement("span", { className: "asisco-pagination__btn-text" }, "Siguiente"),
      /* @__PURE__ */ React.createElement(
        "svg",
        {
          className: "asisco-pagination__icon",
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true"
        },
        /* @__PURE__ */ React.createElement("polyline", { points: "9 18 15 12 9 6" })
      )
    )),
    Array.isArray(pageSizeOptions) && pageSizeOptions.length > 0 && onLimitChange && /* @__PURE__ */ React.createElement("div", { className: "asisco-pagination__page-size" }, /* @__PURE__ */ React.createElement("label", { htmlFor: selectId, className: "asisco-pagination__size-label" }, "Filas por p\xE1gina:"), /* @__PURE__ */ React.createElement(
      "select",
      {
        id: selectId,
        className: "asisco-pagination__select",
        value: safeLimit,
        onChange: handleLimitChange,
        "aria-label": "Elementos por p\xE1gina"
      },
      pageSizeOptions.map((opt) => /* @__PURE__ */ React.createElement("option", { key: opt, value: opt }, opt))
    ))
  );
}

// tests/test_pagination.jsx
console.log("=== TEST SUITE 3: Pagination.jsx Accessibility & UI Conformance ===\n");
function renderPagination(props) {
  return renderToStaticMarkup(/* @__PURE__ */ React2.createElement(Pagination, { ...props }));
}
console.log("[3.1] Testing semantic landmark and aria attributes...");
{
  const html = renderPagination({
    page: 1,
    limit: 20,
    total: 100,
    totalPages: 5,
    onPageChange: () => {
    }
  });
  assert(
    html.includes("<nav") && html.includes('aria-label="Paginaci\xF3n"'),
    'Expected <nav aria-label="Paginaci\xF3n">'
  );
  console.log('  \u2713 Renders <nav aria-label="Paginaci\xF3n">');
  assert(html.includes('role="navigation"'), 'Expected role="navigation"');
  console.log('  \u2713 Renders role="navigation"');
  assert(
    html.includes('aria-label="P\xE1gina anterior"'),
    'Expected aria-label="P\xE1gina anterior"'
  );
  assert(
    html.includes('aria-disabled="true"'),
    'Previous button must have aria-disabled="true" on page 1'
  );
  console.log('  \u2713 Previous button is disabled with aria-disabled="true" on page 1');
  assert(
    html.includes('aria-label="P\xE1gina siguiente"'),
    'Expected aria-label="P\xE1gina siguiente"'
  );
  assert(
    html.includes('aria-label="P\xE1gina siguiente"') && html.includes('aria-disabled="false"'),
    'Next button should have aria-disabled="false" on page 1 of 5'
  );
  console.log("  \u2713 Next button is enabled on page 1 of 5");
  assert(
    html.includes('aria-current="page"'),
    'Active page button must have aria-current="page"'
  );
  console.log('  \u2713 Active page button has aria-current="page"');
  assert(
    html.includes('aria-live="polite"'),
    'Range indicator must have aria-live="polite"'
  );
  assert(
    html.includes("Mostrando") && html.includes("1\u201320") && html.includes("100"),
    `Expected "Mostrando 1\u201320 de 100", got HTML: ${html}`
  );
  console.log('  \u2713 Range indicator displays "Mostrando 1\u201320 de 100" with aria-live="polite"');
  assert(
    html.includes('aria-label="Ir a la p\xE1gina 1"'),
    "Page 1 button must have aria-label"
  );
  assert(
    html.includes('aria-label="Ir a la p\xE1gina 2"'),
    "Page 2 button must have aria-label"
  );
  console.log('  \u2713 Page number buttons have aria-label="Ir a la p\xE1gina {p}"');
}
console.log("\n[3.2] Testing boundary states & edge cases...");
{
  const html = renderPagination({
    page: 5,
    limit: 20,
    total: 95,
    totalPages: 5,
    onPageChange: () => {
    }
  });
  const prevBtnMatch = html.match(/<button[^>]*aria-label="Página anterior"[^>]*>/);
  assert(prevBtnMatch, "Previous button tag not found");
  const prevTag = prevBtnMatch[0];
  assert(!prevTag.includes('disabled=""') && !prevTag.includes("disabled "), "Previous button tag should not have disabled attribute on page 5");
  assert(prevTag.includes('aria-disabled="false"'), 'Previous button should have aria-disabled="false" on page 5');
  const nextBtnMatch = html.match(/<button[^>]*aria-label="Página siguiente"[^>]*>/);
  assert(nextBtnMatch, "Next button tag not found");
  const nextTag = nextBtnMatch[0];
  assert(nextTag.includes("disabled") && nextTag.includes('aria-disabled="true"'), "Next button must be disabled on last page");
  assert(
    html.includes("81\u201395") && html.includes("95"),
    `Expected range 81\u201395 of 95, got HTML: ${html}`
  );
  console.log("  \u2713 Last page correctly enables Previous button, disables Next button, and shows range 81\u201395 of 95");
}
{
  const html = renderPagination({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
    onPageChange: () => {
    }
  });
  assert(
    html.includes("0\u20130") && html.includes("0"),
    `Expected "0\u20130 de 0" on empty dataset, got HTML: ${html}`
  );
  console.log("  \u2713 Empty dataset (total=0) safely renders range 0\u20130 de 0 without negative indices");
}
{
  const html = renderPagination({
    page: 1,
    limit: 20,
    total: 5,
    totalPages: 1,
    onPageChange: () => {
    }
  });
  assert(
    html.includes("1\u20135") && html.includes("5"),
    `Expected "1\u20135 de 5", got HTML: ${html}`
  );
  const prevMatch = html.match(/<button[^>]*aria-label="Página anterior"[^>]*>/)[0];
  const nextMatch = html.match(/<button[^>]*aria-label="Página siguiente"[^>]*>/)[0];
  assert(prevMatch.includes('aria-disabled="true"'), "Previous button must be disabled");
  assert(nextMatch.includes('aria-disabled="true"'), "Next button must be disabled");
  console.log("  \u2713 Single page correctly disables both Previous and Next buttons");
}
console.log("\n[3.3] Testing page size selector options...");
{
  const html = renderPagination({
    page: 1,
    limit: 20,
    total: 100,
    totalPages: 5,
    onPageChange: () => {
    },
    onLimitChange: () => {
    },
    pageSizeOptions: [10, 20, 50]
  });
  assert(
    html.includes("<select") && html.includes('aria-label="Elementos por p\xE1gina"'),
    'Expected <select aria-label="Elementos por p\xE1gina">'
  );
  assert(html.includes('value="10"'), "Expected option 10");
  assert(html.includes('value="20"'), "Expected option 20");
  assert(html.includes('value="50"'), "Expected option 50");
  console.log('  \u2713 Page size selector renders options [10, 20, 50] with aria-label="Elementos por p\xE1gina"');
}
console.log("\n[3.4] Testing smart ellipsis pagination algorithm...");
{
  const htmlStart = renderPagination({ page: 1, limit: 10, total: 200, totalPages: 20, onPageChange: () => {
  } });
  assert(htmlStart.includes("&hellip;") || htmlStart.includes("\u2026"), "Start boundary should contain ellipsis");
  const htmlMid = renderPagination({ page: 10, limit: 10, total: 200, totalPages: 20, onPageChange: () => {
  } });
  const ellipsisCount = (htmlMid.match(/asisco-pagination__ellipsis/g) || []).length;
  assert.equal(ellipsisCount, 2, `Expected 2 ellipses in middle page, got ${ellipsisCount}`);
  assert(htmlMid.includes('aria-label="Ir a la p\xE1gina 9"'), "Expected page 9 button");
  assert(htmlMid.includes('aria-label="Ir a la p\xE1gina 10"'), "Expected page 10 button");
  assert(htmlMid.includes('aria-label="Ir a la p\xE1gina 11"'), "Expected page 11 button");
  console.log("  \u2713 Middle page (10 of 20) correctly renders dual ellipses [1, ..., 9, 10, 11, ..., 20]");
  const htmlEnd = renderPagination({ page: 19, limit: 10, total: 200, totalPages: 20, onPageChange: () => {
  } });
  assert(htmlEnd.includes('aria-label="Ir a la p\xE1gina 16"'), "Expected page 16 button");
  assert(htmlEnd.includes('aria-label="Ir a la p\xE1gina 20"'), "Expected page 20 button");
  console.log("  \u2713 End boundary (19 of 20) correctly renders [1, ..., 16, 17, 18, 19, 20]");
}
console.log("\n[3.5] Testing event handlers execution and callback arguments...");
{
  let targetPage = null;
  let targetLimit = null;
  React2.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = {
    useId: () => ":test-id:"
  };
  const element = Pagination({
    page: 2,
    limit: 20,
    total: 100,
    totalPages: 5,
    onPageChange: (p) => {
      targetPage = p;
    },
    onLimitChange: (l) => {
      targetLimit = l;
    }
  });
  const controlsDiv = element.props.children[1];
  const prevBtn = controlsDiv.props.children[0];
  const pagesList = controlsDiv.props.children[1];
  const nextBtn = controlsDiv.props.children[2];
  const pageSizeDiv = element.props.children[2];
  const selectElem = pageSizeDiv.props.children[1];
  prevBtn.props.onClick();
  assert.equal(targetPage, 1, "Previous click should navigate to page 1");
  nextBtn.props.onClick();
  assert.equal(targetPage, 3, "Next click should navigate to page 3");
  targetPage = null;
  const activePageItem = pagesList.props.children[1];
  activePageItem.props.children.props.onClick();
  assert.equal(targetPage, null, "Clicking active page must not trigger callback");
  selectElem.props.onChange({ target: { value: "50" } });
  assert.equal(targetLimit, 50, "Changing select to 50 should call onLimitChange(50)");
  targetLimit = null;
  selectElem.props.onChange({ target: { value: "invalid" } });
  assert.equal(targetLimit, null, "Invalid limit must not trigger onLimitChange");
  selectElem.props.onChange({ target: { value: "-5" } });
  assert.equal(targetLimit, null, "Negative limit must not trigger onLimitChange");
  console.log("  \u2713 Previous, Next, Page item, and Limit change callbacks execute correctly with validation");
}
console.log("\n=== ALL TEST SUITE 3 ASSERTIONS PASSED ===\n");
