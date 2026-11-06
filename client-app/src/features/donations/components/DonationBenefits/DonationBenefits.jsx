import React from 'react';
import styles from './DonationBenefits.module.css';
import { DONATION_BENEFITS, ORGANIZATION_INFO } from '../../constants/donationOptions.js';
import { CheckIcon, LockIcon } from '../../../../components/ui/Icons.jsx';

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
            <span className={styles.checkIcon} aria-hidden="true">
              <CheckIcon size={12} stroke="white" strokeWidth={3} />
            </span>
            <span className={styles.benefitText}>{benefit}</span>
          </li>
        ))}
      </ul>

      <div className={styles.orgInfo}>
        <LockIcon size={13} style={{ flexShrink: 0 }} />
        <span className={styles.orgText}>
          {ORGANIZATION_INFO.name} · NIT {ORGANIZATION_INFO.nit}
        </span>
      </div>
    </aside>
  );
};

export default DonationBenefits;
