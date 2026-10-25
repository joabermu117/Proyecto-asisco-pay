import React from 'react';
import styles from './DonationBenefits.module.css';
import { DONATION_BENEFITS, ORGANIZATION_INFO } from '../../constants/donationOptions.js';

/** Ícono de check blanco sobre fondo verde */
const CheckIcon = () => (
  <span className={styles.checkIcon} aria-hidden="true">
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="white"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  </span>
);

/** Ícono de candado */
const LockIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

/**
 * Sidebar que muestra los beneficios incluidos en cualquier donación a ASISCO.
 */
const DonationBenefits = () => {
  return (
    <aside className={styles.card} aria-label="Beneficios de tu donación">
      <h2 className={styles.title}>TU DONACIÓN INCLUYE</h2>

      <ul className={styles.benefitsList} role="list">
        {DONATION_BENEFITS.map((benefit, index) => (
          <li key={index} className={styles.benefitItem}>
            <CheckIcon />
            <span className={styles.benefitText}>{benefit}</span>
          </li>
        ))}
      </ul>

      <div className={styles.orgInfo}>
        <LockIcon />
        <span className={styles.orgText}>
          {ORGANIZATION_INFO.name} · NIT {ORGANIZATION_INFO.nit}
        </span>
      </div>
    </aside>
  );
};

export default DonationBenefits;
