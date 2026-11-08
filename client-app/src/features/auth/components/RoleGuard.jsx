// client-app/src/features/auth/components/RoleGuard.jsx
import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { userHasAnyRole } from '../constants/roles.js';
import { ShieldIcon } from '../../../components/ui/Icons.jsx';

/**
 * Componente Guardián de Rutas y Vistas basado en Roles (RBAC).
 *
 * Uso:
 * <RoleGuard allowedRoles={[ROLES.ADMIN]}>
 *   <AdminView />
 * </RoleGuard>
 *
 * Para la vista de firma de certificados:
 * <RoleGuard allowedRoles={[ROLES.REVISOR_FISCAL]}>
 *   <IssueCertificatePage />
 * </RoleGuard>
 */
const RoleGuard = ({
  allowedRoles = [],
  children,
  redirectTo = '/iniciar-sesion',
}) => {
  const { isAuthenticated, user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        style={{
          minHeight: '60vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          color: 'var(--color-text-secondary, #4b5563)',
        }}
      >
        <p>Verificando credenciales y permisos de rol en ms-security...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !userHasAnyRole(user, allowedRoles)) {
    const requiredLabel = allowedRoles.join(' o ');
    return (
      <div
        style={{
          minHeight: '65vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
        }}
      >
        <div
          style={{
            maxWidth: '520px',
            width: '100%',
            background: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '16px',
            padding: '2rem',
            textAlign: 'center',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              background: '#fef2f2',
              color: '#dc2626',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1rem',
            }}
          >
            <ShieldIcon size={24} />
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem', color: '#111827' }}>
            Acceso restringido por rol
          </h2>
          <p style={{ color: '#4b5563', fontSize: '0.95rem', lineHeight: 1.5, marginBottom: '1.25rem' }}>
            Esta sección requiere el rol <strong>{requiredLabel}</strong> en el servicio de
            seguridad. Tu sesión actual tiene el rol <strong>{user.rol || 'SIN_ROL'}</strong>.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link
              to="/"
              style={{
                padding: '0.625rem 1.25rem',
                borderRadius: '8px',
                background: 'var(--color-primary, #0d9488)',
                color: '#ffffff',
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: '0.9rem',
              }}
            >
              Volver al inicio
            </Link>
            <Link
              to="/iniciar-sesion"
              style={{
                padding: '0.625rem 1.25rem',
                borderRadius: '8px',
                border: '1px solid #d1d5db',
                color: '#374151',
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: '0.9rem',
              }}
            >
              Cambiar de cuenta
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
};

export default RoleGuard;
