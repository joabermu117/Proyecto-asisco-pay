import React from 'react';
import { Link } from 'react-router-dom';
import styles from './Footer.module.css';
import { CONTACT_INFO, FOOTER_LINKS } from '../../constants/siteConfig.js';
import { ORGANIZATION_INFO } from '../../features/donations/constants/donationOptions.js';

/**
 * Footer global de ASISCO.
 * Muestra la marca, el tagline, información de contacto y links para donantes.
 */
const Footer = () => {
  return (
    <footer className={styles.footer} role="contentinfo">
      <div className={styles.container}>
        {/* ---- Columna: Marca ---- */}
        <div className={styles.brandCol}>
          <p className={styles.logoText} aria-label="ASISCO">
            <span>asis</span>
            <span className={styles.logoTextAccent}>co</span>
          </p>
          <p className={styles.tagline}>¡No somos Down, somos UP!</p>
          <p className={styles.brandDesc}>
            {ORGANIZATION_INFO.fullName} NIT {ORGANIZATION_INFO.nit}
          </p>
        </div>

        {/* ---- Columna: Contacto ---- */}
        <div className={styles.col}>
          <p className={styles.colTitle}>Contacto</p>
          <p className={styles.colText}>
            {CONTACT_INFO.address}
            <br />
            {CONTACT_INFO.phones.join(' · ')}
            <br />
            {CONTACT_INFO.email}
            <br />
            {CONTACT_INFO.website} · {CONTACT_INFO.social}
          </p>
        </div>

        {/* ---- Columna: Donantes ---- */}
        <div className={styles.col}>
          <p className={styles.colTitle}>Donantes</p>
          {FOOTER_LINKS.donantes.map((link) => (
            <Link key={link.label} to={link.to} className={styles.colLink}>
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
};

export default Footer;
