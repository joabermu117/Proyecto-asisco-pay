// src/utils/pagination.ts

/**
 * Raw query parameters that can be supplied by callers / HTTP requests.
 */
export interface PaginationParams {
  page?: unknown;
  limit?: unknown;
  pageSize?: unknown;
}

/**
 * Normalized pagination configuration ready for database repository queries (Prisma skip / take).
 */
export interface ParsedPagination {
  isPaginated: boolean;
  page: number;
  limit: number;
  skip: number;
  take: number;
}

/**
 * Standard metadata envelope describing current pagination state.
 */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

/**
 * Pure utility function to parse and clamp pagination query parameters.
 *
 * Opt-in behavior:
 * - If neither `page` nor `limit` / `pageSize` was provided in query, `isPaginated` is false.
 * - If either `page` or `limit` / `pageSize` was provided, `isPaginated` is true.
 * - `page` is clamped to integer >= 1 (default 1).
 * - `limit` is clamped to integer between 1 and `maxLimit` (default `defaultLimit`).
 * - `skip` is computed as `(page - 1) * limit`.
 * - `take` is set to `limit`.
 *
 * @param query - Input query object from Express request or direct call
 * @param defaultLimit - Default page size if limit is omitted or invalid (defaults to 20)
 * @param maxLimit - Maximum allowed page size to prevent denial of service (defaults to 100)
 */
export function parsePagination(
  query?: PaginationParams,
  defaultLimit: number = 20,
  maxLimit: number = 100
): ParsedPagination {
  const rawPage = query?.page;
  const hasPage = rawPage !== undefined && rawPage !== null && rawPage !== '';

  const rawLimitVal =
    query?.limit !== undefined && query?.limit !== null && query?.limit !== ''
      ? query.limit
      : query?.pageSize;
  const hasLimit = rawLimitVal !== undefined && rawLimitVal !== null && rawLimitVal !== '';

  const isPaginated = hasPage || hasLimit;

  let page = 1;
  if (hasPage) {
    const parsedPage = Number(rawPage);
    if (!Number.isNaN(parsedPage) && Number.isFinite(parsedPage)) {
      page = Math.max(1, Math.floor(parsedPage));
    }
  }

  let limit = defaultLimit;
  if (hasLimit) {
    const parsedLimit = Number(rawLimitVal);
    if (!Number.isNaN(parsedLimit) && Number.isFinite(parsedLimit)) {
      limit = Math.max(1, Math.min(Math.floor(parsedLimit), maxLimit));
    }
  }

  const skip = (page - 1) * limit;
  const take = limit;

  return {
    isPaginated,
    page,
    limit,
    skip,
    take,
  };
}

/**
 * Builds the pagination metadata object from total records, current page, and page limit.
 *
 * @param total - Total count of records matching the query criteria
 * @param page - Current 1-based page number
 * @param limit - Current page size limit
 */
export function buildPaginationMeta(
  total: number,
  page: number,
  limit: number
): PaginationMeta {
  const safeTotal = Math.max(0, Math.floor(Number(total) || 0));
  const safeLimit = Math.max(1, Math.floor(Number(limit) || 1));
  const safePage = Math.max(1, Math.floor(Number(page) || 1));

  const totalPages = Math.max(1, Math.ceil(safeTotal / safeLimit));
  const hasNext = safePage < totalPages;
  const hasPrev = safePage > 1;

  return {
    page: safePage,
    limit: safeLimit,
    total: safeTotal,
    totalPages,
    hasNext,
    hasPrev,
  };
}
