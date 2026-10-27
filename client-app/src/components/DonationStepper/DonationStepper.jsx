import React from 'react';
import styles from './DonationStepper.module.css';

/** Ícono de check para pasos completados */
const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/**
 * Indicador de pasos del flujo de donación.
 *
 * @param {number} currentStep - Paso activo (1-based)
 */
const STEPS = [
  { id: 1, label: 'Monto' },
  { id: 2, label: 'Tus datos' },
  { id: 3, label: 'Pago' },
];

const DonationStepper = ({ currentStep = 1 }) => {
  return (
    <nav className={styles.stepper} aria-label="Pasos de donación">
      {STEPS.map((step, index) => {
        const isCompleted = step.id < currentStep;
        const isActive    = step.id === currentStep;

        return (
          <React.Fragment key={step.id}>
            <div
              className={`${styles.step} ${isCompleted ? styles.completed : ''} ${isActive ? styles.active : ''}`}
              aria-current={isActive ? 'step' : undefined}
            >
              <span className={styles.circle}>
                {isCompleted ? <CheckIcon /> : step.id}
              </span>
              <span className={styles.label}>{step.label}</span>
            </div>

            {index < STEPS.length - 1 && (
              <div
                className={`${styles.connector} ${isCompleted ? styles.connectorDone : ''}`}
                aria-hidden="true"
              />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default DonationStepper;
