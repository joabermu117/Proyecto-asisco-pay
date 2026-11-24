import React, { useId } from 'react';
import './Pagination.css';

/**
 * Genera el arreglo de números de páginas con elipsis inteligentes.
 *
 * @param {number} page - Página actual (1-indexed).
 * @param {number} totalPages - Total de páginas disponibles.
 * @returns {Array<number|string>} Arreglo con números de página y cadenas '...' para elipsis.
 */
function getPageRange(page, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  if (page <= 4) {
    return [1, 2, 3, 4, 5, '...', totalPages];
  }

  if (page >= totalPages - 3) {
    return [
      1,
      '...',
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  return [1, '...', page - 1, page, page + 1, '...', totalPages];
}

/**
 * Componente accesible y reutilizable de paginación para el panel de administración.
 *
 * @param {Object} props
 * @param {number} [props.page=1] - Página actual (1-indexed).
 * @param {number} [props.limit=20] - Cantidad de elementos por página.
 * @param {number} [props.total=0] - Total de elementos disponibles.
 * @param {number} [props.totalPages=1] - Total de páginas.
 * @param {Function} props.onPageChange - Callback al cambiar de página: `(page: number) => void`.
 * @param {Function} [props.onLimitChange] - Callback al cambiar tamaño de página: `(limit: number) => void`.
 * @param {Array<number>} [props.pageSizeOptions=[10, 20, 50]] - Opciones disponibles en el selector.
 * @param {string} [props.className=''] - Clases CSS adicionales.
 */
export function Pagination({
  page = 1,
  limit = 20,
  total = 0,
  totalPages = 1,
  onPageChange,
  onLimitChange,
  pageSizeOptions = [10, 20, 50],
  className = '',
}) {
  const selectId = useId();

  const safePage = Math.max(1, Math.min(Number(page) || 1, Math.max(1, Number(totalPages) || 1)));
  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeLimit = Math.max(1, Number(limit) || 20);

  // Cálculo del segmento visible: "Mostrando {start}–{end} de {total}"
  const start = safeTotal === 0 ? 0 : (safePage - 1) * safeLimit + 1;
  const end = safeTotal === 0 ? 0 : Math.min(safePage * safeLimit, safeTotal);

  const pages = getPageRange(safePage, safeTotalPages);

  const handlePageClick = (p) => {
    if (typeof p !== 'number') return;
    if (p < 1 || p > safeTotalPages || p === safePage) return;
    onPageChange?.(p);
  };

  const handleLimitChange = (e) => {
    const newLimit = Number(e.target.value);
    if (!isNaN(newLimit) && newLimit > 0) {
      onLimitChange?.(newLimit);
    }
  };

  return (
    <nav
      className={`asisco-pagination ${className}`.trim()}
      aria-label="Paginación"
      role="navigation"
    >
      {/* Indicador de segmento visible */}
      <div className="asisco-pagination__info" aria-live="polite">
        Mostrando <span className="asisco-pagination__range">{start}–{end}</span> de{' '}
        <span className="asisco-pagination__total">{safeTotal.toLocaleString('es-CO')}</span>
      </div>

      {/* Controles de navegación */}
      <div className="asisco-pagination__controls">
        {/* Botón Anterior */}
        <button
          type="button"
          className="asisco-pagination__btn asisco-pagination__btn--nav"
          onClick={() => handlePageClick(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Página anterior"
          aria-disabled={safePage <= 1}
        >
          <svg
            className="asisco-pagination__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
          <span className="asisco-pagination__btn-text">Anterior</span>
        </button>

        {/* Lista de páginas con numeración y elipsis */}
        <ul className="asisco-pagination__pages" role="list">
          {pages.map((item, index) => {
            if (item === '...') {
              return (
                <li key={`ellipsis-${index}`} className="asisco-pagination__item" role="presentation">
                  <span className="asisco-pagination__ellipsis" aria-hidden="true">
                    &hellip;
                  </span>
                </li>
              );
            }

            const isCurrent = item === safePage;
            return (
              <li key={`page-${item}`} className="asisco-pagination__item" role="presentation">
                <button
                  type="button"
                  className={`asisco-pagination__btn asisco-pagination__btn--page ${
                    isCurrent ? 'asisco-pagination__btn--active' : ''
                  }`}
                  onClick={() => handlePageClick(item)}
                  aria-label={`Ir a la página ${item}`}
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {item}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Botón Siguiente */}
        <button
          type="button"
          className="asisco-pagination__btn asisco-pagination__btn--nav"
          onClick={() => handlePageClick(safePage + 1)}
          disabled={safePage >= safeTotalPages}
          aria-label="Página siguiente"
          aria-disabled={safePage >= safeTotalPages}
        >
          <span className="asisco-pagination__btn-text">Siguiente</span>
          <svg
            className="asisco-pagination__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {/* Selector de tamaño de página */}
      {Array.isArray(pageSizeOptions) && pageSizeOptions.length > 0 && onLimitChange && (
        <div className="asisco-pagination__page-size">
          <label htmlFor={selectId} className="asisco-pagination__size-label">
            Filas por página:
          </label>
          <select
            id={selectId}
            className="asisco-pagination__select"
            value={safeLimit}
            onChange={handleLimitChange}
            aria-label="Elementos por página"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      )}
    </nav>
  );
}

export default Pagination;
