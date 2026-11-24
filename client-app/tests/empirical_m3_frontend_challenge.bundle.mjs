var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// client-app/src/features/admin/hooks/usePaginatedResource.js
var usePaginatedResource_exports = {};
__export(usePaginatedResource_exports, {
  default: () => usePaginatedResource_default,
  usePaginatedResource: () => usePaginatedResource
});
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
function usePaginatedResource(fetchPageFn, options = {}) {
  const {
    initialPage = 1,
    initialLimit = 20,
    filters: externalFilters = {},
    debounceMs = 300,
    enabled = true,
    keepPreviousData = true
  } = options;
  const [page, setPageState] = useState(() => Number(initialPage) || 1);
  const [limit, setLimitState] = useState(() => Number(initialLimit) || 20);
  const [filters, setInternalFilters] = useState(() => externalFilters || {});
  const [debouncedFilters, setDebouncedFilters] = useState(() => externalFilters || {});
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState(null);
  const [pagination, setPagination] = useState({
    page: Number(initialPage) || 1,
    limit: Number(initialLimit) || 20,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false
  });
  const [isLoading, setIsLoading] = useState(() => enabled !== false);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState(null);
  const [refetchTrigger, setRefetchTrigger] = useState(0);
  const fetchPageFnRef = useRef(fetchPageFn);
  useEffect(() => {
    fetchPageFnRef.current = fetchPageFn;
  });
  const abortControllerRef = useRef(null);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  const prevExternalFiltersSerialized = useRef(JSON.stringify(externalFilters || {}));
  useEffect(() => {
    const serialized = JSON.stringify(externalFilters || {});
    if (serialized !== prevExternalFiltersSerialized.current) {
      prevExternalFiltersSerialized.current = serialized;
      setInternalFilters(externalFilters || {});
    }
  }, [externalFilters]);
  const isFirstFilterMount = useRef(true);
  useEffect(() => {
    if (isFirstFilterMount.current) {
      isFirstFilterMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedFilters(filters);
      setPageState(1);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [filters, debounceMs]);
  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      setIsFetching(false);
      return;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let isCurrent = true;
    async function executeQuery() {
      setIsFetching(true);
      if (!keepPreviousData || !Array.isArray(dataRef.current) || dataRef.current.length === 0) {
        setIsLoading(true);
      }
      try {
        const queryParams = {
          page,
          limit,
          ...debouncedFilters,
          signal: controller.signal
        };
        const fetchOptions = {
          signal: controller.signal
        };
        const response = await fetchPageFnRef.current(queryParams, fetchOptions);
        if (!isCurrent || controller.signal.aborted) {
          return;
        }
        const rawData = response?.data !== void 0 ? response.data : response;
        const normalizedData = Array.isArray(rawData) ? rawData : rawData?.items || [];
        const rawMeta = response?.meta || null;
        const paginationMeta = rawMeta?.pagination || {
          page,
          limit,
          total: normalizedData.length,
          totalPages: Math.max(1, Math.ceil(normalizedData.length / limit)),
          hasNext: false,
          hasPrev: false
        };
        setData(normalizedData);
        setMeta(rawMeta);
        setPagination(paginationMeta);
        setError(null);
      } catch (err) {
        if (!isCurrent || controller.signal.aborted || err?.name === "AbortError") {
          return;
        }
        setError(err);
      } finally {
        if (isCurrent && !controller.signal.aborted) {
          setIsLoading(false);
          setIsFetching(false);
        }
      }
    }
    executeQuery();
    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, [page, limit, debouncedFilters, refetchTrigger, enabled, keepPreviousData]);
  const setPage = useCallback((nextPageOrFn) => {
    setPageState((prev) => {
      const resolved = typeof nextPageOrFn === "function" ? nextPageOrFn(prev) : nextPageOrFn;
      const num = Number(resolved);
      return isNaN(num) || num < 1 ? 1 : num;
    });
  }, []);
  const setLimit = useCallback((nextLimitOrFn) => {
    setLimitState((prev) => {
      const resolved = typeof nextLimitOrFn === "function" ? nextLimitOrFn(prev) : nextLimitOrFn;
      const num = Number(resolved);
      return isNaN(num) || num < 1 ? 20 : num;
    });
    setPageState(1);
  }, []);
  const setFilters = useCallback((nextFiltersOrFn) => {
    setInternalFilters((prev) => {
      const resolved = typeof nextFiltersOrFn === "function" ? nextFiltersOrFn(prev) : nextFiltersOrFn;
      return resolved || {};
    });
  }, []);
  const setSearch = useCallback((searchTerm) => {
    setFilters((prev) => ({
      ...prev,
      search: searchTerm
    }));
  }, [setFilters]);
  const refetch = useCallback(() => {
    setRefetchTrigger((c) => c + 1);
  }, []);
  const total = useMemo(() => {
    return pagination?.total ?? (Array.isArray(data) ? data.length : 0);
  }, [pagination?.total, data]);
  const totalPages = useMemo(() => {
    return pagination?.totalPages ?? Math.max(1, Math.ceil(total / limit));
  }, [pagination?.totalPages, total, limit]);
  const hasNext = useMemo(() => {
    return pagination?.hasNext ?? page < totalPages;
  }, [pagination?.hasNext, page, totalPages]);
  const hasPrev = useMemo(() => {
    return pagination?.hasPrev ?? page > 1;
  }, [pagination?.hasPrev, page]);
  return {
    data,
    meta,
    pagination,
    total,
    totalPages,
    hasNext,
    hasPrev,
    page,
    limit,
    filters,
    isLoading,
    isFetching,
    error,
    setPage,
    setLimit,
    setFilters,
    setSearch,
    refetch
  };
}
var usePaginatedResource_default;
var init_usePaginatedResource = __esm({
  "client-app/src/features/admin/hooks/usePaginatedResource.js"() {
    usePaginatedResource_default = usePaginatedResource;
  }
});

// client-app/tests/empirical_m3_frontend_challenge.js
import React2 from "react";
import { renderToStaticMarkup } from "react-dom/server";
import assert from "node:assert";

// client-app/src/components/ui/Pagination.jsx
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

// client-app/src/features/admin/services/adminApi.js
var DEFAULT_API_BASE = import.meta.env?.VITE_API_URL || "/api";
var FALLBACK_API_BASE = "http://localhost:3000/api";
var TOKEN_STORAGE_KEY = "asisco_auth_token";
function getStoredAuthToken() {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}
function normalizeEndpoint(endpoint = "") {
  if (typeof endpoint !== "string") return "";
  const trimmed = endpoint.trim();
  if (trimmed.startsWith("/api/")) {
    return trimmed.replace(/^\/api/, "");
  }
  if (trimmed === "/api") {
    return "";
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}
async function performRequest(endpoint, options = {}) {
  const normalizedPath = normalizeEndpoint(endpoint);
  const token = options.token || getStoredAuthToken();
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
  const fetchConfig = {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
      ...options.headers || {}
    }
  };
  let response;
  try {
    response = await fetch(`${DEFAULT_API_BASE}${normalizedPath}`, fetchConfig);
    const contentType = response.headers.get("content-type") || "";
    if (DEFAULT_API_BASE === "/api" && response.ok && contentType.includes("text/html")) {
      response = await fetch(`${FALLBACK_API_BASE}${normalizedPath}`, fetchConfig);
    }
  } catch (networkErr) {
    if (options.signal?.aborted || networkErr?.name === "AbortError") {
      throw networkErr;
    }
    if (DEFAULT_API_BASE === "/api") {
      response = await fetch(`${FALLBACK_API_BASE}${normalizedPath}`, fetchConfig);
    } else {
      throw networkErr;
    }
  }
  const json = await response.json().catch(() => null);
  if (!response.ok || json && json.success === false) {
    const details = json?.error?.details;
    const detailMsg = Array.isArray(details) && details.length > 0 ? details.map((d) => d.message).join(". ") : null;
    const message = detailMsg || json?.error?.message || json?.message || `Error al procesar la solicitud (HTTP ${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.details = details || [];
    throw error;
  }
  return json;
}
async function adminApiRequest(path, options = {}) {
  const json = await performRequest(path, options);
  return json?.data ?? json;
}
async function adminApiRequestWithMeta(endpoint, options = {}) {
  const json = await performRequest(endpoint, options);
  return {
    data: json?.data ?? json,
    meta: json?.meta || null
  };
}
function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  const ignoredKeys = /* @__PURE__ */ new Set(["signal", "token", "headers"]);
  Object.entries(params).forEach(([key, val]) => {
    if (ignoredKeys.has(key)) return;
    if (val !== void 0 && val !== null && String(val).trim() !== "") {
      searchParams.set(key, String(val).trim());
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}
async function fetchDonorsPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/donors${buildQueryString(params)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchDonorsStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/donors/stats${buildQueryString(filters)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchDonationsPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/donations${buildQueryString(params)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchDonationsStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/donations/stats${buildQueryString(filters)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchSponsorshipsPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/sponsorships${buildQueryString(params)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchSponsorshipsStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/sponsorships/stats${buildQueryString(filters)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchCertificatesPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/certificates${buildQueryString(params)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchCertificatesStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/certificates/stats${buildQueryString(filters)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchMessagesPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/contributor-messages${buildQueryString(params)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchMessagesStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/contributor-messages/stats${buildQueryString(filters)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchEvidencesPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/evidences${buildQueryString(params)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchEvidencesStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/evidences/stats${buildQueryString(filters)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchInitiativesPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/initiatives${buildQueryString(params)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}
async function fetchInitiativesStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/initiatives/stats${buildQueryString(filters)}`, {
    method: "GET",
    ...options,
    ...signal ? { signal } : {}
  });
}

// client-app/tests/empirical_m3_frontend_challenge.js
console.log("========================================================================");
console.log("   EMPIRICAL CHALLENGER: MILESTONE 3 FRONTEND ADVERSARIAL TEST SUITE    ");
console.log("========================================================================\n");
var totalTests = 0;
var passedTests = 0;
var failedTests = 0;
var failures = [];
async function test(suite, name, fn) {
  totalTests++;
  const label = `[${suite}] ${name}`;
  try {
    const res = fn();
    if (res && typeof res.then === "function") {
      await res;
    }
    passedTests++;
    console.log(`  \u2713 [PASS] ${label}`);
  } catch (err) {
    failedTests++;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`  \u2717 [FAIL] ${label} -> ${message}`);
    failures.push({ suite, name, error: message });
  }
}
function getButtonByAriaLabel(html, ariaLabel) {
  const re = new RegExp(`<button[^>]*aria-label="${ariaLabel}"[^>]*>[\\s\\S]*?<\\/button>`);
  const match = html.match(re);
  return match ? match[0] : null;
}
await test("SUITE 1: Pagination", 'total = 0 displays "Mostrando 0\u20130 de 0" and disables navigation buttons', () => {
  const html = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  assert.match(html, /Mostrando\s+<span[^>]*>0–0<\/span>\s+de\s+<span[^>]*>0<\/span>/);
  const prevBtn = getButtonByAriaLabel(html, "P\xE1gina anterior");
  assert(prevBtn, "Previous button must exist");
  assert(prevBtn.includes('disabled=""'), "Previous button must have disabled attribute");
  assert(prevBtn.includes('aria-disabled="true"'), 'Previous button must have aria-disabled="true"');
  const nextBtn = getButtonByAriaLabel(html, "P\xE1gina siguiente");
  assert(nextBtn, "Next button must exist");
  assert(nextBtn.includes('disabled=""'), "Next button must have disabled attribute");
  assert(nextBtn.includes('aria-disabled="true"'), 'Next button must have aria-disabled="true"');
});
await test("SUITE 1: Pagination", "totalPages = 0 or 1 sets safeTotalPages = 1 and disables nav buttons", () => {
  const html0 = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 1,
      limit: 20,
      total: 5,
      totalPages: 0,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  const prev0 = getButtonByAriaLabel(html0, "P\xE1gina anterior");
  const next0 = getButtonByAriaLabel(html0, "P\xE1gina siguiente");
  assert(prev0?.includes('disabled=""'), "Prev must be disabled when totalPages=0");
  assert(next0?.includes('disabled=""'), "Next must be disabled when totalPages=0");
  const html1 = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 1,
      limit: 20,
      total: 15,
      totalPages: 1,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  const prev1 = getButtonByAriaLabel(html1, "P\xE1gina anterior");
  const next1 = getButtonByAriaLabel(html1, "P\xE1gina siguiente");
  assert(prev1?.includes('disabled=""'), "Prev must be disabled when totalPages=1");
  assert(next1?.includes('disabled=""'), "Next must be disabled when totalPages=1");
  const p1Btn = getButtonByAriaLabel(html1, "Ir a la p\xE1gina 1");
  assert(p1Btn, "Button 1 must exist");
  assert(p1Btn.includes('aria-current="page"'), "Button 1 must be active");
  assert.doesNotMatch(html1, /ellipsis/);
});
await test("SUITE 1: Pagination", "totalPages = 7 renders all 7 numeric buttons without ellipsis", () => {
  const html = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 4,
      limit: 10,
      total: 70,
      totalPages: 7,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  for (let i = 1; i <= 7; i++) {
    const btn = getButtonByAriaLabel(html, `Ir a la p\xE1gina ${i}`);
    assert(btn, `Button for page ${i} must exist`);
  }
  assert.doesNotMatch(html, /ellipsis/);
  const p4Btn = getButtonByAriaLabel(html, "Ir a la p\xE1gina 4");
  assert(p4Btn?.includes('aria-current="page"'), "Page 4 must be active");
  const prev = getButtonByAriaLabel(html, "P\xE1gina anterior");
  const next = getButtonByAriaLabel(html, "P\xE1gina siguiente");
  assert(!prev?.includes('disabled=""'), "Prev must be enabled on page 4");
  assert(!next?.includes('disabled=""'), "Next must be enabled on page 4");
});
await test("SUITE 1: Pagination", 'totalPages = 20, page = 1 renders start boundary [1, 2, 3, 4, 5, "...", 20]', () => {
  const html = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 1,
      limit: 10,
      total: 200,
      totalPages: 20,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  for (let i = 1; i <= 5; i++) {
    assert(getButtonByAriaLabel(html, `Ir a la p\xE1gina ${i}`), `Button ${i} must exist`);
  }
  assert.match(html, /asisco-pagination__ellipsis/);
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 20"), "Button 20 must exist");
  assert.strictEqual(getButtonByAriaLabel(html, "Ir a la p\xE1gina 6"), null);
  const prev = getButtonByAriaLabel(html, "P\xE1gina anterior");
  const next = getButtonByAriaLabel(html, "P\xE1gina siguiente");
  assert(prev?.includes('disabled=""'), "Prev must be disabled on page 1");
  assert(!next?.includes('disabled=""'), "Next must be enabled on page 1");
});
await test("SUITE 1: Pagination", 'totalPages = 20, page = 5 renders middle range [1, "...", 4, 5, 6, "...", 20]', () => {
  const html = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 5,
      limit: 10,
      total: 200,
      totalPages: 20,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 1"));
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 4"));
  const p5 = getButtonByAriaLabel(html, "Ir a la p\xE1gina 5");
  assert(p5?.includes('aria-current="page"'), "Page 5 must be active");
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 6"));
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 20"));
  const ellipsisMatches = html.match(/asisco-pagination__ellipsis/g);
  assert.strictEqual(ellipsisMatches?.length, 2);
  const prev = getButtonByAriaLabel(html, "P\xE1gina anterior");
  const next = getButtonByAriaLabel(html, "P\xE1gina siguiente");
  assert(!prev?.includes('disabled=""'), "Prev must be enabled on page 5");
  assert(!next?.includes('disabled=""'), "Next must be enabled on page 5");
});
await test("SUITE 1: Pagination", 'totalPages = 20, page = 10 renders middle range [1, "...", 9, 10, 11, "...", 20]', () => {
  const html = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 10,
      limit: 10,
      total: 200,
      totalPages: 20,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 1"));
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 9"));
  const p10 = getButtonByAriaLabel(html, "Ir a la p\xE1gina 10");
  assert(p10?.includes('aria-current="page"'), "Page 10 must be active");
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 11"));
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 20"));
  const ellipsisMatches = html.match(/asisco-pagination__ellipsis/g);
  assert.strictEqual(ellipsisMatches?.length, 2);
});
await test("SUITE 1: Pagination", 'totalPages = 20, page = 20 renders end boundary [1, "...", 16, 17, 18, 19, 20]', () => {
  const html = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 20,
      limit: 10,
      total: 200,
      totalPages: 20,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  assert(getButtonByAriaLabel(html, "Ir a la p\xE1gina 1"));
  assert.match(html, /asisco-pagination__ellipsis/);
  for (let i = 16; i <= 20; i++) {
    assert(getButtonByAriaLabel(html, `Ir a la p\xE1gina ${i}`));
  }
  const p20 = getButtonByAriaLabel(html, "Ir a la p\xE1gina 20");
  assert(p20?.includes('aria-current="page"'), "Page 20 must be active");
  const prev = getButtonByAriaLabel(html, "P\xE1gina anterior");
  const next = getButtonByAriaLabel(html, "P\xE1gina siguiente");
  assert(!prev?.includes('disabled=""'), "Prev must be enabled on page 20");
  assert(next?.includes('disabled=""'), "Next must be disabled on page 20");
});
await test("SUITE 1: Pagination", "out-of-bounds page requests (page < 1 or page > totalPages) clamp safely", () => {
  const htmlLow = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: -5,
      limit: 20,
      total: 100,
      totalPages: 5,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  const p1 = getButtonByAriaLabel(htmlLow, "Ir a la p\xE1gina 1");
  assert(p1?.includes('aria-current="page"'), "Should clamp -5 to page 1");
  assert.match(htmlLow, /Mostrando <span[^>]*>1–20<\/span> de/);
  const htmlHigh = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 99,
      limit: 20,
      total: 100,
      totalPages: 5,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  const p5 = getButtonByAriaLabel(htmlHigh, "Ir a la p\xE1gina 5");
  assert(p5?.includes('aria-current="page"'), "Should clamp 99 to page 5");
  assert.match(htmlHigh, /Mostrando <span[^>]*>81–100<\/span> de/);
  const htmlInvalid = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: "invalid",
      limit: 20,
      total: 50,
      totalPages: 3,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  const pInv = getButtonByAriaLabel(htmlInvalid, "Ir a la p\xE1gina 1");
  assert(pInv?.includes('aria-current="page"'), "Should clamp invalid string to page 1");
});
await test("SUITE 1: Pagination", "page size selector renders options [10, 20, 50] with correct selected value", () => {
  const html = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 1,
      limit: 50,
      total: 150,
      totalPages: 3,
      pageSizeOptions: [10, 20, 50],
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  assert.match(html, /<select[^>]*aria-label="Elementos por página"/);
  assert.match(html, /<option value="10">10<\/option>/);
  assert.match(html, /<option value="20">20<\/option>/);
  assert.match(html, /<option value="50" selected="">50<\/option>/);
});
await test("SUITE 1: Pagination", "direct click and limit change handler logic validation", () => {
  let changedPage = null;
  let changedLimit = null;
  const clientInternals = React2.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE || React2.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  const prevDispatcher = clientInternals ? clientInternals.H : null;
  if (clientInternals) {
    clientInternals.H = { useId: () => ":test-id:" };
  }
  let element;
  try {
    element = Pagination({
      page: 2,
      limit: 20,
      total: 100,
      totalPages: 5,
      onPageChange: (p) => {
        changedPage = p;
      },
      onLimitChange: (l) => {
        changedLimit = l;
      }
    });
  } finally {
    if (clientInternals) {
      clientInternals.H = prevDispatcher;
    }
  }
  const controlsDiv = element.props.children[1];
  const prevBtn = controlsDiv.props.children[0];
  const pagesList = controlsDiv.props.children[1];
  const nextBtn = controlsDiv.props.children[2];
  const pageSizeDiv = element.props.children[2];
  const selectElem = pageSizeDiv.props.children[1];
  prevBtn.props.onClick();
  assert.strictEqual(changedPage, 1);
  nextBtn.props.onClick();
  assert.strictEqual(changedPage, 3);
  changedPage = null;
  const page2Item = pagesList.props.children[1];
  page2Item.props.children.props.onClick();
  assert.strictEqual(changedPage, null, "Clicking active page must not trigger callback");
  const elementWithEllipsis = (() => {
    if (clientInternals) clientInternals.H = { useId: () => ":test-id:" };
    try {
      return Pagination({
        page: 1,
        limit: 10,
        total: 200,
        totalPages: 20,
        onPageChange: (p) => {
          changedPage = p;
        }
      });
    } finally {
      if (clientInternals) clientInternals.H = prevDispatcher;
    }
  })();
  const ellipsisItem = elementWithEllipsis.props.children[1].props.children[1].props.children[5];
  assert.strictEqual(ellipsisItem.props.children.props.onClick, void 0);
  selectElem.props.onChange({ target: { value: "50" } });
  assert.strictEqual(changedLimit, 50);
  changedLimit = null;
  selectElem.props.onChange({ target: { value: "-10" } });
  assert.strictEqual(changedLimit, null);
  selectElem.props.onChange({ target: { value: "invalid" } });
  assert.strictEqual(changedLimit, null);
});
await test("SUITE 1: Pagination", "WCAG accessibility attributes comply with standards", () => {
  const html = renderToStaticMarkup(
    React2.createElement(Pagination, {
      page: 1,
      limit: 20,
      total: 100,
      totalPages: 5,
      onPageChange: () => {
      },
      onLimitChange: () => {
      }
    })
  );
  assert.match(html, /<nav[^>]*aria-label="Paginación"[^>]*role="navigation"/);
  assert.match(html, /<div class="asisco-pagination__info" aria-live="polite"/);
  assert.match(html, /<ul class="asisco-pagination__pages" role="list"/);
  assert.match(html, /<svg[^>]*aria-hidden="true"/);
});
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
        const val = typeof initialValue === "function" ? initialValue() : initialValue;
        stateSlots.push(val);
      }
      const setState = (nextVal) => {
        const current = stateSlots[idx];
        const resolved = typeof nextVal === "function" ? nextVal(current) : nextVal;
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
    }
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
    const clientInternals = React2.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE || React2.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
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
    for (let i = 0; i < effectSlots.length; i++) {
      const slot = effectSlots[i];
      if (slot && slot.hasChanged) {
        if (typeof slot.cleanup === "function") {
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
        if (slot && typeof slot.cleanup === "function") {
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
    }
  };
}
var { usePaginatedResource: usePaginatedResource2 } = await Promise.resolve().then(() => (init_usePaginatedResource(), usePaginatedResource_exports));
await test("SUITE 2: usePaginatedResource", "initial state matches contracts", () => {
  const fetchMock = async () => ({
    data: [{ id: 1, nombre: "Test" }],
    meta: { pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNext: false, hasPrev: false } }
  });
  const harness = createHookHarness(usePaginatedResource2);
  const result = harness.mount(fetchMock, { initialPage: 1, initialLimit: 20 });
  assert.strictEqual(result.page, 1);
  assert.strictEqual(result.limit, 20);
  assert.strictEqual(result.isLoading, true);
  assert.deepStrictEqual(result.filters, {});
  harness.unmount();
});
await test("SUITE 2: usePaginatedResource", "debounce logic: rapid keystrokes trigger only 1 fetch after 300ms", async () => {
  const fetchCalls = [];
  const fetchMock = async (params) => {
    fetchCalls.push({ search: params.search, page: params.page });
    return {
      data: [{ id: 1, name: `Result for ${params.search}` }],
      meta: { pagination: { page: params.page, limit: 20, total: 1, totalPages: 1 } }
    };
  };
  const harness = createHookHarness(usePaginatedResource2);
  harness.mount(fetchMock, { debounceMs: 100 });
  await harness.waitForNextUpdate(10);
  assert.strictEqual(fetchCalls.length, 1);
  harness.getResult().setSearch("r");
  await harness.waitForNextUpdate(20);
  harness.getResult().setSearch("re");
  await harness.waitForNextUpdate(20);
  harness.getResult().setSearch("rec");
  await harness.waitForNextUpdate(20);
  harness.getResult().setSearch("recaudo");
  assert.strictEqual(fetchCalls.length, 1);
  await harness.waitForNextUpdate(130);
  assert.strictEqual(fetchCalls.length, 2);
  assert.strictEqual(fetchCalls[1].search, "recaudo");
  harness.unmount();
});
await test("SUITE 2: usePaginatedResource", "AbortController cancellation on rapid page switching", async () => {
  const abortedSignals = [];
  const completedPages = [];
  const fetchMock = async (params, options) => {
    const signal = options?.signal || params?.signal;
    if (signal) {
      signal.addEventListener("abort", () => {
        abortedSignals.push(params.page);
      });
    }
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, 80);
      signal?.addEventListener("abort", () => {
        clearTimeout(t);
        const err = new Error("Request aborted");
        err.name = "AbortError";
        reject(err);
      });
    });
    completedPages.push(params.page);
    return {
      data: [{ id: params.page, label: `Page ${params.page}` }],
      meta: { pagination: { page: params.page, limit: 20, total: 100, totalPages: 5 } }
    };
  };
  const harness = createHookHarness(usePaginatedResource2);
  harness.mount(fetchMock, { initialPage: 1 });
  await harness.waitForNextUpdate(10);
  harness.getResult().setPage(2);
  await harness.waitForNextUpdate(10);
  harness.getResult().setPage(3);
  assert(abortedSignals.includes(1) || abortedSignals.includes(2), "Earlier page requests must be aborted");
  await harness.waitForNextUpdate(150);
  assert.strictEqual(harness.getResult().error, null);
  assert.strictEqual(harness.getResult().page, 3);
  harness.unmount();
});
await test("SUITE 2: usePaginatedResource", "auto-reset: changing filters or limit resets page to 1", async () => {
  const fetchMock = async (params) => ({
    data: [{ id: params.page }],
    meta: { pagination: { page: params.page, limit: params.limit, total: 100, totalPages: 5 } }
  });
  const harness = createHookHarness(usePaginatedResource2);
  harness.mount(fetchMock, { debounceMs: 50 });
  harness.getResult().setPage(4);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 4);
  harness.getResult().setSearch("filtro_nuevo");
  await harness.waitForNextUpdate(80);
  assert.strictEqual(harness.getResult().page, 1);
  harness.getResult().setPage(3);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 3);
  harness.getResult().setLimit(50);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 1);
  assert.strictEqual(harness.getResult().limit, 50);
  harness.unmount();
});
await test("SUITE 2: usePaginatedResource", "setPage out-of-bounds inputs clamp safely to 1", async () => {
  const fetchMock = async (params) => ({
    data: [],
    meta: { pagination: { page: params.page, limit: 20, total: 0, totalPages: 1 } }
  });
  const harness = createHookHarness(usePaginatedResource2);
  harness.mount(fetchMock);
  harness.getResult().setPage(-10);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 1);
  harness.getResult().setPage(0);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 1);
  harness.getResult().setPage("not-a-number");
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().page, 1);
  harness.unmount();
});
await test("SUITE 2: usePaginatedResource", "keepPreviousData preserves previous dataset while fetching next page", async () => {
  let resolvePage2;
  const fetchMock = async (params) => {
    if (params.page === 2) {
      await new Promise((r) => {
        resolvePage2 = r;
      });
    }
    return {
      data: [{ id: params.page, item: `Item from page ${params.page}` }],
      meta: { pagination: { page: params.page, limit: 20, total: 40, totalPages: 2 } }
    };
  };
  const harness = createHookHarness(usePaginatedResource2);
  harness.mount(fetchMock, { keepPreviousData: true });
  await harness.waitForNextUpdate(10);
  assert.deepStrictEqual(harness.getResult().data, [{ id: 1, item: "Item from page 1" }]);
  harness.getResult().setPage(2);
  await harness.waitForNextUpdate(10);
  assert.strictEqual(harness.getResult().isFetching, true);
  assert.deepStrictEqual(harness.getResult().data, [{ id: 1, item: "Item from page 1" }]);
  resolvePage2();
  await harness.waitForNextUpdate(10);
  assert.deepStrictEqual(harness.getResult().data, [{ id: 2, item: "Item from page 2" }]);
  assert.strictEqual(harness.getResult().isFetching, false);
  harness.unmount();
});
await test("SUITE 3: adminApi", "adminApiRequestWithMeta unwraps backend payload and returns { data, meta }", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      return new Response(
        JSON.stringify({
          success: true,
          data: [{ id: "don-1", monto: 5e4 }],
          meta: {
            timestamp: "2026-11-10T00:00:00Z",
            pagination: {
              page: 1,
              limit: 20,
              total: 1,
              totalPages: 1,
              hasNext: false,
              hasPrev: false
            }
          }
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };
    const res = await adminApiRequestWithMeta("/donations?page=1&limit=20");
    assert.deepStrictEqual(res.data, [{ id: "don-1", monto: 5e4 }]);
    assert.strictEqual(res.meta?.pagination?.total, 1);
    assert.strictEqual(res.meta?.pagination?.page, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
await test("SUITE 3: adminApi", "adminApiRequest returns unwrapped data (backward compatibility)", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          success: true,
          data: [{ id: "don-1" }, { id: "don-2" }],
          meta: { pagination: { total: 2 } }
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };
    const data = await adminApiRequest("/donations");
    assert.strictEqual(Array.isArray(data), true);
    assert.strictEqual(data.length, 2);
    assert.strictEqual(data.meta, void 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
await test("SUITE 3: adminApi", "handles legacy backend payload without meta returning { data, meta: null }", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          success: true,
          data: [{ id: "legacy-1" }]
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };
    const res = await adminApiRequestWithMeta("/donations");
    assert.deepStrictEqual(res.data, [{ id: "legacy-1" }]);
    assert.strictEqual(res.meta, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
await test("SUITE 3: adminApi", "throws detailed error on HTTP error or success: false", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            message: "Validation failed",
            details: [{ message: "El campo monto es obligatorio" }]
          }
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    };
    await assert.rejects(
      async () => {
        await adminApiRequestWithMeta("/donations");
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
await test("SUITE 3: adminApi", "AbortError propagation: does not retry fallback URL when request is cancelled", async () => {
  const originalFetch = globalThis.fetch;
  let fetchAttempts = 0;
  try {
    globalThis.fetch = async (url, options) => {
      fetchAttempts++;
      const err = new Error("The operation was aborted");
      err.name = "AbortError";
      throw err;
    };
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      async () => {
        await adminApiRequestWithMeta("/donations", { signal: controller.signal });
      },
      (err) => {
        assert.strictEqual(err.name, "AbortError");
        return true;
      }
    );
    assert.strictEqual(fetchAttempts, 1, "Cancelled request must not trigger fallback retry");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
await test("SUITE 3: adminApi", "all 7 page fetchers invoke expected endpoints with query strings and signals", async () => {
  const originalFetch = globalThis.fetch;
  const captured = [];
  try {
    globalThis.fetch = async (url, options) => {
      captured.push({ url, signal: options?.signal });
      return new Response(
        JSON.stringify({ success: true, data: [], meta: { pagination: {} } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };
    const testSignal = new AbortController().signal;
    await fetchDonationsPage({ page: 1, limit: 10, tipo: "MONETARIA", signal: testSignal });
    await fetchDonorsPage({ page: 2, limit: 20, search: "Carlos" }, { signal: testSignal });
    await fetchSponsorshipsPage({ page: 1, limit: 10, estado: "ACTIVA" });
    await fetchCertificatesPage({ page: 3, limit: 50, deduplicar: true });
    await fetchMessagesPage({ page: 1, limit: 20, canal: "WEB" });
    await fetchEvidencesPage({ page: 1, limit: 10, search: "entrega" });
    await fetchInitiativesPage({ page: 2, limit: 10, estado: "ACTIVA" });
    assert.strictEqual(captured.length, 7);
    assert.match(captured[0].url, /\/donations\?page=1&limit=10&tipo=MONETARIA/);
    assert.strictEqual(captured[0].signal, testSignal);
    assert.doesNotMatch(captured[0].url, /signal=/);
    assert.match(captured[1].url, /\/donors\?page=2&limit=20&search=Carlos/);
    assert.strictEqual(captured[1].signal, testSignal);
    assert.match(captured[2].url, /\/sponsorships\?page=1&limit=10&estado=ACTIVA/);
    assert.match(captured[3].url, /\/certificates\?page=3&limit=50&deduplicar=true/);
    assert.match(captured[4].url, /\/contributor-messages\?page=1&limit=20&canal=WEB/);
    assert.match(captured[5].url, /\/evidences\?page=1&limit=10&search=entrega/);
    assert.match(captured[6].url, /\/initiatives\?page=2&limit=10&estado=ACTIVA/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
await test("SUITE 3: adminApi", "all 7 stats fetchers invoke /stats endpoints before /:id routes", async () => {
  const originalFetch = globalThis.fetch;
  const capturedUrls = [];
  try {
    globalThis.fetch = async (url) => {
      capturedUrls.push(url);
      return new Response(
        JSON.stringify({ success: true, data: { total: 42, metrics: {} } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };
    await fetchDonationsStats({ tipo: "MONETARIA" });
    await fetchDonorsStats({ search: "Empresa" });
    await fetchSponsorshipsStats({ estado: "ACTIVA" });
    await fetchCertificatesStats({ year: "2026" });
    await fetchMessagesStats({ canal: "EMAIL" });
    await fetchEvidencesStats({ tag: "ESCUELA" });
    await fetchInitiativesStats({ estado: "ACTIVA" });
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
console.log("\n========================================================================");
console.log("                          FINAL TEST SUMMARY                            ");
console.log("========================================================================");
console.log(`Total Executed: ${totalTests}`);
console.log(`Passed:         ${passedTests}`);
console.log(`Failed:         ${failedTests}`);
if (failures.length > 0) {
  console.log("\nFAILURES DETAIL:");
  failures.forEach((f, i) => {
    console.log(`  ${i + 1}. [${f.suite}] ${f.name} -> ${f.error}`);
  });
  process.exit(1);
} else {
  console.log("\nVerdict: ALL EMPIRICAL CHALLENGES PASSED SUCCESSFULLY (0 FAILURES)");
  process.exit(0);
}
