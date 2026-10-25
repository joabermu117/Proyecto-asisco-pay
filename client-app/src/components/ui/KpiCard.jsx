import React from 'react';
import './KpiCard.css';

/**
 * Tarjeta de indicador clave (KPI) unificada con el estilo de Certificados de Donación.
 * @param {string|number} value - Valor principal destacado
 * @param {string} label - Etiqueta descriptiva principal
 * @param {string} [sublabel] - Subtítulo o comparativa opcional (ej. "+12% vs 2023")
 * @param {'default'|'primary'|'amber'|'purple'} [tone='default'] - Tono de color del número e ícono
 * @param {React.ReactNode} [icon] - Ícono opcional superior
 */
const KpiCard = ({ value, label, sublabel, tone = 'default', icon = null }) => {
  return (
    <article className="asisco-kpi-card">
      {icon && (
        <div className={`asisco-kpi-card__icon asisco-kpi-card__icon--${tone}`}>
          {icon}
        </div>
      )}
      <div className={`asisco-kpi-card__value asisco-kpi-card__value--${tone}`}>
        {value}
      </div>
      <div className="asisco-kpi-card__label">{label}</div>
      {sublabel && <div className="asisco-kpi-card__sublabel">{sublabel}</div>}
    </article>
  );
};

export default KpiCard;
