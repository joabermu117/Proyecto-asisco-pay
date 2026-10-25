import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import styles from './Navbar.module.css';

/**
 * Links de navegación principal.
 * Todos apuntan a "/" de momento; se actualizarán cuando se creen las rutas correspondientes.
 */
const NAV_LINKS = [
  { label: 'Donar', to: '/' },
  { label: 'Donar en especie', to: '/' },
  { label: 'Voluntariado', to: '/' },
  { label: 'Mis certificados', to: '/' },
];

/**
 * Barra de navegación principal de ASISCO.
 * Contiene el logo, links de navegación y el CTA de donación.
 */
const Navbar = () => {
  return (
    <nav className={styles.navbar} role="navigation" aria-label="Navegación principal">
      <div className={styles.container}>
        {/* Logo */}
        <Link to="/" className={styles.logo} aria-label="Ir al inicio">
          <span className={styles.logoA}>a</span>
          <span className={styles.logoRest}>sisco</span>
        </Link>

        {/* Links */}
        <ul className={styles.navLinks} role="list">
          {NAV_LINKS.map((link) => (
            <li key={link.label}>
              <NavLink to={link.to} className={styles.navLink}>
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* CTA */}
        <Link to="/" className={styles.ctaButton} id="navbar-donar-ahora">
          Donar ahora
        </Link>
      </div>
    </nav>
  );
};

export default Navbar;
