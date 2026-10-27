import React from 'react';
import './FilterPills.css';

/**
 * Barra de filtros tipo píldora (ej: Todos, Por emitir, En firma, Expedidos, Enviados).
 */
const FilterPills = ({ options = [], activeValue, onChange }) => {
  return (
    <div className="asisco-filter-pills" role="tablist" aria-label="Filtros de estado">
      {options.map((option) => {
        const isActive = activeValue === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`asisco-filter-pill ${isActive ? 'asisco-filter-pill--active' : ''}`}
            onClick={() => onChange(option.value)}
          >
            <span>{option.label}</span>
            {typeof option.count === 'number' && (
              <span className="asisco-filter-pill__count">{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default FilterPills;
