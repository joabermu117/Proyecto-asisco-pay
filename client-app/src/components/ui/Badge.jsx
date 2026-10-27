import React from 'react';
import './Badge.css';

/**
 * Componente reutilizable de etiqueta de estado o categoría.
 * Variantes soportadas:
 * - 'por-emitir' | 'pendiente' | 'bono' (Ámbar cálido)
 * - 'en-firma' | 'padrino' | 'activo' (Verde azulado suave)
 * - 'enviado' (Verde azulado sólido)
 * - 'expedido' | 'neutral' (Gris neutro)
 * - 'unica' (Morado suave)
 */
const Badge = ({ children, variant = 'neutral', showDot = false, className = '' }) => {
  return (
    <span className={`asisco-badge asisco-badge--${variant} ${className}`}>
      {showDot && <span className="asisco-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
};

export default Badge;
