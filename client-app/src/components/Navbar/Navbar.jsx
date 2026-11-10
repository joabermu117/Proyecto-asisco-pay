import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import styles from './Navbar.module.css';
import logoAsisco from '../../assets/logo-asiscoup-navbar.png';
import { useAuth } from '../../features/auth/context/AuthContext.jsx';

/**
 * Links de navegación principal hacia las diferentes vistas.
 */
const NAV_LINKS = [
  { label: 'Donar',            to: '/donar' },
  { label: 'Donar materiales', to: '/donar-en-especie' },
  { label: 'Donar servicios',  to: '/voluntariado' },
];

/**
 * Barra de navegación principal de ASISCO.
 * Contiene el logo real (imagen), links de navegación interactivos y el botón de inicio de sesión o menú de usuario.
 */
const Navbar = () => {
  const { isAuthenticated, user, donor, logout } = useAuth();
  const navigate = useNavigate();
  const displayName = donor?.nombre_razon_social || user?.nombre || 'Mi Perfil';
  const firstName = displayName.split(' ')[0] || displayName;

  const handleLogout = () => {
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

        {/* Links */}
        <nav role="navigation" aria-label="Navegación principal">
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

        {/* Estado de Sesión */}
        {isAuthenticated ? (
          <div className={styles.userMenu}>
            <div className={styles.userBadge} title={user?.email || displayName}>
              {firstName}
            </div>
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
    </header>
  );
};

export default Navbar;
