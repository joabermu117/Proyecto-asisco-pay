import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import styles from './Navbar.module.css';
import logoAsisco from '../../assets/logo-asisco.png';

/**
 * Links de navegación principal hacia las diferentes vistas.
 */
const NAV_LINKS = [
  { label: 'Donar',            to: '/donar' },
  { label: 'Donar en especie', to: '/donar-en-especie' },
  { label: 'Voluntariado',     to: '/voluntariado' },
  { label: 'Mis certificados', to: '/mis-certificados' },
];

/**
 * Barra de navegación principal de ASISCO.
 * Contiene el logo real (imagen), links de navegación interactivos y el CTA de donación.
 */
const Navbar = () => {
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

        {/* CTA */}
        <Link to="/donar" className={styles.ctaButton} id="navbar-donar-ahora">
          Donar ahora
        </Link>
      </div>
    </header>
  );
};

export default Navbar;
