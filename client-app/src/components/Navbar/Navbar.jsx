import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import styles from './Navbar.module.css';
import logoAsisco from '../../assets/logo-asiscoup-navbar.png';
import { useAuth } from '../../features/auth/context/AuthContext.jsx';
import { isUserAdmin, isUserRevisorFiscal } from '../../features/auth/constants/roles.js';

/**
 * Links de navegación principal hacia las diferentes vistas.
 */
const NAV_LINKS = [
  { label: 'Donar',            to: '/donar' },
  { label: 'Donar materiales', to: '/donar-en-especie' },
  { label: 'Donar servicios',  to: '/voluntariado' },
  { label: 'Impacto',          to: '/impacto' },
];

/**
 * Barra de navegación principal de ASISCO.
 * Contiene el logo real (imagen), links de navegación interactivos,
 * menú hamburguesa responsive en móvil y accesos por rol cuando el usuario inicia sesión.
 */
const Navbar = () => {
  const { isAuthenticated, user, donor, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const displayName = donor?.nombre_razon_social || user?.nombre || 'Mi Perfil';
  const firstName = displayName.split(' ')[0] || displayName;
  const showAdminLink = isAuthenticated && isUserAdmin(user);
  const showRevisorLink = isAuthenticated && isUserRevisorFiscal(user) && !showAdminLink;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
    navigate('/', { replace: true });
  };

  return (
    <header className={styles.navbar} role="banner">
      <div className={styles.container}>
        {/* Logo */}
        <Link to="/" className={styles.logo} aria-label="Ir al inicio — ASISCO">
          <img src={logoAsisco} alt="ASISCO" className={styles.logoImg} />
        </Link>

        {/* Links Desktop */}
        <nav className={styles.desktopNav} role="navigation" aria-label="Navegación principal">
          <ul className={styles.navLinks} role="list">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Estado de Sesión Desktop */}
        <div className={styles.desktopActions}>
          {isAuthenticated ? (
            <div className={styles.userMenu}>
              <div className={styles.userBadge} title={user?.email || displayName}>
                {firstName}
              </div>
              {showAdminLink && (
                <Link
                  to="/admin/inicio"
                  className={styles.roleButton}
                  id="navbar-panel-admin"
                  aria-label="Ir al Panel Administrativo"
                >
                  Panel Admin
                </Link>
              )}
              {showRevisorLink && (
                <Link
                  to="/admin/certificados"
                  className={styles.roleButton}
                  id="navbar-panel-certificados"
                  aria-label="Ir a firma de certificados"
                >
                  Certificados
                </Link>
              )}
              <Link
                to="/mi-cuenta"
                className={styles.accountButton}
                id="navbar-mi-cuenta"
                aria-label="Ir a Mi Cuenta"
              >
                Mi Cuenta
              </Link>
              <button
                type="button"
                className={styles.logoutButton}
                id="navbar-cerrar-sesion"
                aria-label="Cerrar sesión"
                onClick={handleLogout}
              >
                Cerrar sesión
              </button>
            </div>
          ) : (
            <Link
              to="/iniciar-sesion"
              className={styles.loginButton}
              id="navbar-iniciar-sesion"
              aria-label="Iniciar sesión"
            >
              Iniciar sesión
            </Link>
          )}
        </div>

        {/* Botón Hamburguesa Móvil */}
        <button
          type="button"
          className={styles.mobileMenuBtn}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-menu"
          aria-label={mobileMenuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
          id="navbar-mobile-toggle"
        >
          {mobileMenuOpen ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          )}
        </button>
      </div>

      {/* Menú Desplegable Móvil */}
      {mobileMenuOpen && (
        <div id="mobile-nav-menu" className={styles.mobileMenu} role="navigation" aria-label="Menú móvil">
          <ul className={styles.mobileNavLinks} role="list">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`
                  }
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className={styles.mobileActions}>
            {isAuthenticated ? (
              <>
                <div className={styles.mobileUserBadge}>Hola, {firstName}</div>
                {showAdminLink && (
                  <Link
                    to="/admin/inicio"
                    className={styles.mobileRoleBtn}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Panel Admin
                  </Link>
                )}
                {showRevisorLink && (
                  <Link
                    to="/admin/certificados"
                    className={styles.mobileRoleBtn}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Certificados
                  </Link>
                )}
                <Link
                  to="/mi-cuenta"
                  className={styles.mobilePrimaryBtn}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Mi Cuenta
                </Link>
                <button
                  type="button"
                  className={styles.mobileLogoutBtn}
                  onClick={handleLogout}
                >
                  Cerrar sesión
                </button>
              </>
            ) : (
              <Link
                to="/iniciar-sesion"
                className={styles.mobilePrimaryBtn}
                onClick={() => setMobileMenuOpen(false)}
              >
                Iniciar sesión
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
