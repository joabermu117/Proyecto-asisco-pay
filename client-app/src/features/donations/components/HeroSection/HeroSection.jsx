import React from 'react';
import { Link } from 'react-router-dom';
import styles from './HeroSection.module.css';
import imagenHero from '../../../../assets/imagen-hero.jpg';

/**
 * Sección hero de la landing page.
 * Muestra el mensaje principal de ASISCO y el llamado a la acción principal.
 */
const HeroSection = () => {
  const handleScrollToPadrino = (e) => {
    const el = document.getElementById('plan-padrino');
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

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
            <Link to="/donar" className={styles.primaryBtn} id="hero-donar-ahora">
              Donar ahora →
            </Link>
            <a
              href="#plan-padrino"
              onClick={handleScrollToPadrino}
              className={styles.secondaryBtn}
              id="hero-plan-padrino"
            >
              Conoce el Plan Padrino
            </a>
          </div>
        </div>

        <div className={styles.imageCard}>
          <img
            src={imagenHero}
            alt="Participantes de ASISCO durante una actividad al aire libre"
          />
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
