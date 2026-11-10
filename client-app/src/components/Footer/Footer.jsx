import React from 'react';
import { Link } from 'react-router-dom';
import styles from './Footer.module.css';
import { CONTACT_INFO, FOOTER_LINKS } from '../../constants/siteConfig.js';
import { ORGANIZATION_INFO } from '../../features/donations/constants/donationOptions.js';
import footerLogo from '../../assets/logo-asiscoup-navbar.png';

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
          <img
            className={styles.logo}
            src={footerLogo}
            alt="ASISCO UP, ¡No somos Down, somos UP!"
          />
          <p className={styles.brandDesc}>
            {ORGANIZATION_INFO.fullName} NIT {ORGANIZATION_INFO.nit}
          </p>
          <a
            className={styles.instagramLink}
            href="https://www.instagram.com/asiscoup/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Síguenos en Instagram"
          >
            <svg
              className={styles.instagramIcon}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="0.75" fill="currentColor" stroke="none" />
            </svg>
            <span>Instagram</span>
          </a>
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
