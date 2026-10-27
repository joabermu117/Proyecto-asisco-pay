import React from 'react';
import './Button.css';

/**
 * Botón modular para llamados a la acción (CTAs) y acciones de tabla.
 * Variantes: 'primary' | 'outline' | 'subtle' | 'link'
 */
const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  icon = null,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
}) => {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={[
        'asisco-btn',
        `asisco-btn--${variant}`,
        `asisco-btn--${size}`,
        fullWidth ? 'asisco-btn--full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {icon && <span className="asisco-btn__icon">{icon}</span>}
      <span>{children}</span>
    </button>
  );
};

export default Button;
