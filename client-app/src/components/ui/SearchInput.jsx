import React from 'react';
import { SearchIcon } from './Icons.jsx';
import './SearchInput.css';

const SearchInput = ({ value, onChange, placeholder = 'Buscar...', className = '' }) => {
  return (
    <div className={`asisco-search ${className}`}>
      <span className="asisco-search__icon" aria-hidden="true">
        <SearchIcon size={17} />
      </span>
      <input
        type="search"
        className="asisco-search__input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </div>
  );
};

export default SearchInput;
