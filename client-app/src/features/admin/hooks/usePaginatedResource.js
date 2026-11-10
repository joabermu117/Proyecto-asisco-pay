import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Hook reutilizable para gestionar recursos paginados desde el backend.
 *
 * @param {Function} fetchPageFn - Función que realiza la petición paginada. Recibe `(params, options)`.
 * @param {Object} options
 * @param {number} [options.initialPage=1] - Página inicial (1-indexed).
 * @param {number} [options.initialLimit=20] - Tamaño de página por defecto (10, 20, 50).
 * @param {Object} [options.filters={}] - Filtros iniciales (búsqueda, estados, etc.).
 * @param {number} [options.debounceMs=300] - Tiempo de debounce para cambios de filtros/búsqueda.
 * @param {boolean} [options.enabled=true] - Si la petición automática está habilitada.
 * @param {boolean} [options.keepPreviousData=true] - Preserva datos anteriores durante la navegación para evitar parpadeos.
 */
export function usePaginatedResource(fetchPageFn, options = {}) {
  const {
    initialPage = 1,
    initialLimit = 20,
    filters: externalFilters = {},
    debounceMs = 300,
    enabled = true,
    keepPreviousData = true,
  } = options;

  // Estado de paginación y filtros
  const [page, setPageState] = useState(() => Number(initialPage) || 1);
  const [limit, setLimitState] = useState(() => Number(initialLimit) || 20);
  const [filters, setInternalFilters] = useState(() => externalFilters || {});
  const [debouncedFilters, setDebouncedFilters] = useState(() => externalFilters || {});

  // Datos y metadatos del recurso
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState(null);
  const [pagination, setPagination] = useState({
    page: Number(initialPage) || 1,
    limit: Number(initialLimit) || 20,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });

  // Estados de carga y error
  const [isLoading, setIsLoading] = useState(() => enabled !== false);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState(null);
  const [refetchTrigger, setRefetchTrigger] = useState(0);

  // Referencias para evitar re-ejecuciones innecesarias y fugas de memoria
  const fetchPageFnRef = useRef(fetchPageFn);
  useEffect(() => {
    fetchPageFnRef.current = fetchPageFn;
  });

  const abortControllerRef = useRef(null);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Sincronizar externalFilters si cambia desde el exterior
  const prevExternalFiltersSerialized = useRef(JSON.stringify(externalFilters || {}));
  useEffect(() => {
    const serialized = JSON.stringify(externalFilters || {});
    if (serialized !== prevExternalFiltersSerialized.current) {
      prevExternalFiltersSerialized.current = serialized;
      setInternalFilters(externalFilters || {});
    }
  }, [externalFilters]);

  // Debounce para cambios en `filters`: espera debounceMs antes de actualizar y reinicia página a 1
  const isFirstFilterMount = useRef(true);
  useEffect(() => {
    if (isFirstFilterMount.current) {
      isFirstFilterMount.current = false;
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedFilters(filters);
      setPageState(1); // Reinicio automático a página 1 al cambiar filtros
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [filters, debounceMs]);

  // Ejecución de la consulta con AbortController
  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      setIsFetching(false);
      return;
    }

    // Cancelar la petición anterior en vuelo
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
          signal: controller.signal,
        };

        const fetchOptions = {
          signal: controller.signal,
        };

        const response = await fetchPageFnRef.current(queryParams, fetchOptions);

        if (!isCurrent || controller.signal.aborted) {
          return;
        }

        const rawData = response?.data !== undefined ? response.data : response;
        const normalizedData = Array.isArray(rawData) ? rawData : (rawData?.items || []);
        const rawMeta = response?.meta || null;

        const paginationMeta = rawMeta?.pagination || {
          page,
          limit,
          total: normalizedData.length,
          totalPages: Math.max(1, Math.ceil(normalizedData.length / limit)),
          hasNext: false,
          hasPrev: false,
        };

        setData(normalizedData);
        setMeta(rawMeta);
        setPagination(paginationMeta);
        setError(null);
      } catch (err) {
        if (!isCurrent || controller.signal.aborted || err?.name === 'AbortError') {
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

  // Handlers para el consumidor
  const setPage = useCallback((nextPageOrFn) => {
    setPageState((prev) => {
      const resolved = typeof nextPageOrFn === 'function' ? nextPageOrFn(prev) : nextPageOrFn;
      const num = Number(resolved);
      return isNaN(num) || num < 1 ? 1 : num;
    });
  }, []);

  const setLimit = useCallback((nextLimitOrFn) => {
    setLimitState((prev) => {
      const resolved = typeof nextLimitOrFn === 'function' ? nextLimitOrFn(prev) : nextLimitOrFn;
      const num = Number(resolved);
      return isNaN(num) || num < 1 ? 20 : num;
    });
    setPageState(1); // Reiniciar a página 1 al cambiar tamaño de página
  }, []);

  const setFilters = useCallback((nextFiltersOrFn) => {
    setInternalFilters((prev) => {
      const resolved = typeof nextFiltersOrFn === 'function' ? nextFiltersOrFn(prev) : nextFiltersOrFn;
      return resolved || {};
    });
  }, []);

  const setSearch = useCallback((searchTerm) => {
    setFilters((prev) => ({
      ...prev,
      search: searchTerm,
    }));
  }, [setFilters]);

  const refetch = useCallback(() => {
    setRefetchTrigger((c) => c + 1);
  }, []);

  // Campos calculados
  const total = useMemo(() => {
    return pagination?.total ?? (Array.isArray(data) ? data.length : 0);
  }, [pagination?.total, data]);

  const totalPages = useMemo(() => {
    return pagination?.totalPages ?? Math.max(1, Math.ceil(total / limit));
  }, [pagination?.totalPages, total, limit]);

  const hasNext = useMemo(() => {
    return pagination?.hasNext ?? (page < totalPages);
  }, [pagination?.hasNext, page, totalPages]);

  const hasPrev = useMemo(() => {
    return pagination?.hasPrev ?? (page > 1);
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
    refetch,
  };
}

export default usePaginatedResource;
