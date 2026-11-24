import React from 'react';
import ImpactoSection from '../../donations/components/ImpactoSection/ImpactoSection.jsx';

/**
 * Página dedicada de Impacto y Transparencia (/impacto).
 */
const ImpactoPage = () => {
  return (
    <main>
      <section
        style={{
          backgroundColor: 'var(--color-primary, #1d635b)',
          color: '#ffffff',
          padding: '48px 16px 40px',
          textAlign: 'center',
        }}
        aria-labelledby="impacto-page-title"
      >
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>
          <span
            style={{
              display: 'inline-block',
              padding: '4px 14px',
              borderRadius: '9999px',
              border: '1px solid rgba(255, 255, 255, 0.45)',
              fontSize: '0.75rem',
              fontWeight: 800,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              marginBottom: '12px',
            }}
          >
            Fundación ASISCO UP · Manizales
          </span>
          <h1
            id="impacto-page-title"
            style={{
              fontSize: 'clamp(1.9rem, 4vw, 2.6rem)',
              fontWeight: 800,
              margin: '0 0 12px',
              lineHeight: 1.18,
              color: '#ffffff',
            }}
          >
            Impacto y transparencia
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '1rem',
              lineHeight: 1.65,
              color: 'rgba(255, 255, 255, 0.9)',
            }}
          >
            Conoce cómo cada donación y cada padrino fortalecen los programas de
            educación, arte, danza, deporte y acompañamiento familiar en Manizales.
          </p>
        </div>
      </section>
      <ImpactoSection />
    </main>
  );
};

export default ImpactoPage;
