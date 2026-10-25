import React from 'react';
import { Link } from 'react-router-dom';
import styles from './HeroSection.module.css';

/** Ícono SVG de imagen placeholder */
const ImagePlaceholderIcon = () => (
  <svg
    width="30"
    height="30"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <polyline points="21 15 16 10 5 21" />
  </svg>
);

/**
 * Sección hero de la landing page.
 * Muestra el mensaje principal de ASISCO y un placeholder de imagen de actividades.
 */
const HeroSection = () => {
  return (
    <section className={styles.section} aria-label="Sección principal">
      <div className={styles.container}>
        {/* ---- Contenido textual ---- */}
        <div className={styles.content}>
          <span className={styles.badge} role="note">
            ASOCIACIÓN DE INTERÉS SOCIAL COMUNITARIO
          </span>

          <h1 className={styles.heading}>
            Cada vida merece{' '}
            <span className={styles.headingHighlight}>llegar lejos.</span>
          </h1>

          <p className={styles.description}>
            Desde 2004 acompañamos a personas con síndrome de Down y a sus familias en Manizales
            con educación no formal, estimulación temprana y programas deportivos, recreativos y
            culturales.
          </p>

          <div className={styles.actions}>
            <Link to="/" className={styles.primaryBtn} id="hero-donar-ahora">
              Donar ahora →
            </Link>
            <Link to="/" className={styles.secondaryBtn} id="hero-plan-padrino">
              Conoce el Plan Padrino
            </Link>
          </div>
        </div>

        {/* ---- Card de imagen provisional ---- */}
        <div className={styles.imageCard} aria-label="Foto de actividades de la fundación">
          <div className={styles.imagePlaceholderIcon}>
            <ImagePlaceholderIcon />
          </div>
          <p className={styles.imageCardTitle}>Foto de actividades</p>
          <p className={styles.imageCardSubtitle}>
            La entrega la fundación, con autorización de imagen
          </p>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
