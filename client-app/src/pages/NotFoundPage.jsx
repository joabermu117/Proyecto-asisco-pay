import React from 'react';
import { Link } from 'react-router-dom';

const NotFoundPage = () => {
  return (
    <main
      style={{
        minHeight: '68vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 16px',
        backgroundColor: 'var(--color-bg-section, #f5f9f8)',
      }}
    >
      <div
        style={{
          maxWidth: '520px',
          width: '100%',
          backgroundColor: '#ffffff',
          borderRadius: '20px',
          padding: '40px 28px',
          textAlign: 'center',
          boxShadow: '0 8px 28px rgba(17, 24, 39, 0.06)',
          border: '1px solid var(--color-border-light, #e5e7eb)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '6px 16px',
            borderRadius: '9999px',
            backgroundColor: '#fef3e2',
            color: '#b45309',
            fontWeight: 800,
            fontSize: '0.85rem',
            letterSpacing: '0.06em',
            marginBottom: '16px',
          }}
        >
          ERROR 404
        </div>

        <h1
          style={{
            fontSize: 'clamp(1.6rem, 4vw, 2rem)',
            fontWeight: 800,
            color: 'var(--color-text-dark, #111827)',
            margin: '0 0 12px',
          }}
        >
          No encontramos esta página
        </h1>

        <p
          style={{
            color: 'var(--color-text-medium, #4b5563)',
            fontSize: '0.96rem',
            lineHeight: 1.65,
            margin: '0 0 28px',
          }}
        >
          Es posible que el enlace haya cambiado o que la dirección esté mal escrita. Puedes volver
          al inicio para seguir conociendo los programas de la Fundación ASISCO UP.
        </p>

        <div
          style={{
            display: 'flex',
            gap: '12px',
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '12px 24px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-primary, #1d635b)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.95rem',
              textDecoration: 'none',
            }}
          >
            Volver al inicio
          </Link>
          <Link
            to="/donar"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '12px 24px',
              borderRadius: '10px',
              border: '1.5px solid var(--color-primary, #1d635b)',
              color: 'var(--color-primary, #1d635b)',
              fontWeight: 700,
              fontSize: '0.95rem',
              textDecoration: 'none',
            }}
          >
            Ir a donar
          </Link>
        </div>
      </div>
    </main>
  );
};

export default NotFoundPage;
