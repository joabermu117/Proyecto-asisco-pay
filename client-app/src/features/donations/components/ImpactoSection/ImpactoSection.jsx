import React from 'react';
import styles from './ImpactoSection.module.css';

/* Íconos SVG para las tarjetas */
const BookIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const PeopleIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const GiftIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 12 20 22 4 22 4 12" />
    <rect x="2" y="7" width="20" height="5" />
    <line x1="12" y1="22" x2="12" y2="7" />
    <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
    <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
  </svg>
);

const BabyIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2a5 5 0 0 0-5 5v3a5 5 0 0 0 10 0V7a5 5 0 0 0-5-5z" />
    <path d="M12 14c-4.42 0-8 3.58-8 8h16c0-4.42-3.58-8-8-8z" />
  </svg>
);

const SportIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
    <path d="M2 12h20" />
  </svg>
);

const PaletteIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
    <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
    <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
    <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
  </svg>
);

/**
 * Sección de impacto y transparencia.
 * Muestra "Tu aporte logró..." (3 logros) y "¿En qué se invierte tu donación?" (4 áreas + meta de recaudación).
 */
const ImpactoSection = () => {
  return (
    <section aria-label="Impacto y transparencia">
      {/* 1. Tu aporte logró */}
      <div className={styles.achievementsSection}>
        <div className={styles.container}>
          <span className={styles.pillBadge} role="note">
            CIFRAS POR CONFIRMAR CON LA FUNDACIÓN
          </span>

          <h2 className={styles.achievementsTitle}>Tu aporte logró…</h2>

          <div className={styles.cardsGrid3}>
            {/* Card 1 */}
            <article className={`${styles.achievementCard} ${styles.achievementCardGreen}`}>
              <div className={`${styles.cardIconCircle} ${styles.iconGreen}`} aria-hidden="true">
                <BookIcon />
              </div>
              <p className={styles.achievementText}>
                <strong>$50.000</strong> compraron materiales de estimulación para una semana de
                trabajo en casa.
              </p>
              <span className={`${styles.cardTag} ${styles.tagGreen}`}>
                • «niños beneficiados este mes»
              </span>
            </article>

            {/* Card 2 */}
            <article className={`${styles.achievementCard} ${styles.achievementCardOrange}`}>
              <div className={`${styles.cardIconCircle} ${styles.iconOrange}`} aria-hidden="true">
                <PeopleIcon />
              </div>
              <p className={styles.achievementText}>
                <strong>Los padrinos de este mes</strong> renovaron los insumos del taller de arte y
                autonomía.
              </p>
              <span className={`${styles.cardTag} ${styles.tagOrange}`}>
                • «padrinos activos»
              </span>
            </article>

            {/* Card 3 */}
            <article className={`${styles.achievementCard} ${styles.achievementCardGreen}`}>
              <div className={`${styles.cardIconCircle} ${styles.iconGreen}`} aria-hidden="true">
                <GiftIcon />
              </div>
              <p className={styles.achievementText}>
                <strong>Una donación en especie</strong> de 20 colchones llegó a las familias
                damnificadas por el terremoto de agosto.
              </p>
              <span className={`${styles.cardTag} ${styles.tagGreen}`}>
                • Certificado 012-2026
              </span>
            </article>
          </div>
        </div>
      </div>

      {/* 2. ¿En qué se invierte tu donación? */}
      <div className={styles.investmentSection}>
        <div className={styles.container}>
          <div className={styles.investmentHeader}>
            <div>
              <span className={styles.transparencyBadge}>TRANSPARENCIA</span>
              <h2 className={styles.investmentTitle}>¿En qué se invierte tu donación?</h2>
            </div>
            <p className={styles.investmentDesc}>
              En los programas sociales que la asociación desarrolla en Manizales. La distribución
              exacta de los recursos la publica la fundación en su informe anual.
            </p>
          </div>

          <div className={styles.categoriesGrid}>
            <article className={`${styles.categoryCard} ${styles.categoryTeal}`}>
              <div className={styles.categoryIconWrapper} aria-hidden="true">
                <BookIcon />
              </div>
              <h3 className={styles.categoryTitle}>Educación no formal</h3>
              <p className={styles.categoryText}>
                Lectura, escritura, matemáticas funcionales y habilidades para la vida diaria.
              </p>
            </article>

            <article className={`${styles.categoryCard} ${styles.categoryOrange}`}>
              <div className={styles.categoryIconWrapper} aria-hidden="true">
                <BabyIcon />
              </div>
              <h3 className={styles.categoryTitle}>Estimulación temprana</h3>
              <p className={styles.categoryText}>
                Acompañamiento a bebés y niños pequeños y orientación a sus familias.
              </p>
            </article>

            <article className={`${styles.categoryCard} ${styles.categoryTeal}`}>
              <div className={styles.categoryIconWrapper} aria-hidden="true">
                <SportIcon />
              </div>
              <h3 className={styles.categoryTitle}>Deporte y recreación</h3>
              <p className={styles.categoryText}>
                Actividad física adaptada, juego y salidas recreativas.
              </p>
            </article>

            <article className={`${styles.categoryCard} ${styles.categoryOrange}`}>
              <div className={styles.categoryIconWrapper} aria-hidden="true">
                <PaletteIcon />
              </div>
              <h3 className={styles.categoryTitle}>Arte y cultura</h3>
              <p className={styles.categoryText}>
                Danza, música y artes plásticas para expresarse y participar.
              </p>
            </article>
          </div>

          {/* Box de Meta de Recaudación */}
          <div className={styles.goalCard}>
            <div className={styles.goalInfo}>
              <span className={styles.goalBadge}>META DE RECAUDACIÓN 2026</span>
              <h3 className={styles.goalTitle}>«$ recaudado» de «$ meta»</h3>
              <p className={styles.goalSubtitle}>
                La fundación define la meta y actualiza el avance cada mes.
              </p>
            </div>

            <div className={styles.goalProgressWrapper}>
              <div className={styles.progressBarTrack} role="progressbar" aria-valuenow="55" aria-valuemin="0" aria-valuemax="100">
                <div className={styles.progressBarFill} style={{ width: '55%' }} />
              </div>
              <span className={styles.progressLabel}>Avance de ejemplo</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ImpactoSection;
