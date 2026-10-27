import React from 'react';
import { Link } from 'react-router-dom';
import styles from './OtrasFormasSection.module.css';
import { OTRAS_FORMAS_CARDS } from '../../../../constants/siteConfig.js';

/** Ícono de regalo (donar en especie) */
const GiftIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="20 12 20 22 4 22 4 12" />
    <rect x="2" y="7" width="20" height="5" />
    <line x1="12" y1="22" x2="12" y2="7" />
    <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
    <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
  </svg>
);

/** Ícono de personas (voluntariado) */
const PeopleIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const ICON_MAP = {
  gift: GiftIcon,
  people: PeopleIcon,
};

/**
 * Sección "Otras formas de ayudar".
 * Presenta tarjetas para donar en especie y para el voluntariado.
 */
const OtrasFormasSection = () => {
  return (
    <section className={styles.section} aria-label="Otras formas de ayudar">
      <div className={styles.container}>
        <h2 className={styles.heading}>Otras formas de ayudar</h2>

        <div className={styles.grid} role="list">
          {OTRAS_FORMAS_CARDS.map((card) => {
            const IconComponent = ICON_MAP[card.icon];
            return (
              <article key={card.id} className={styles.card} role="listitem">
                <div className={styles.iconWrapper} aria-hidden="true">
                  {IconComponent && <IconComponent />}
                </div>
                <h3 className={styles.cardTitle}>{card.title}</h3>
                <p className={styles.cardDescription}>{card.description}</p>
                <Link to={card.to} className={styles.cardLink}>
                  {card.ctaLabel} →
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default OtrasFormasSection;
