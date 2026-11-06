import React from 'react';
import logoAsisco from '../../assets/logo-asiscoup.png';

/**
 * Logo oficial de ASISCO (Asociación de Interés Social Comunitario)
 */
const AsiscoLogo = ({ size = 'md' }) => {
  const dimensions = {
    sm: { height: 38 },
    md: { height: 44 },
    lg: { height: 52 },
  }[size] || { height: 44 };

  return (
    <div className="asisco-logo-wrapper" style={{ display: 'inline-flex', alignItems: 'center' }}>
      <img
        src={logoAsisco}
        alt="ASISCO — Asociación de Interés Social Comunitario"
        style={{
          height: `${dimensions.height}px`,
          width: 'auto',
          display: 'block',
          objectFit: 'contain',
        }}
      />
    </div>
  );
};

export default AsiscoLogo;
