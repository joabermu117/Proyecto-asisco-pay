import React from 'react';
import { Link } from 'react-router-dom';
import styles from './OtrasFormasSection.module.css';
import { OTRAS_FORMAS_CARDS } from '../../../../constants/siteConfig.js';
import { GiftIcon, UsersIcon } from '../../../../components/ui/Icons.jsx';

const ICON_MAP = {
  gift: GiftIcon,
  people: UsersIcon,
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
                  {IconComponent && <IconComponent size={22} strokeWidth={1.8} />}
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
