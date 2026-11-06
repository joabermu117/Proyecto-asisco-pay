import React from 'react';
import styles from './DonationStepper.module.css';
import { CheckIcon } from '../ui/Icons.jsx';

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
        const isActive = step.id === currentStep;

        return (
          <React.Fragment key={step.id}>
            <div
              className={`${styles.step} ${isCompleted ? styles.completed : ''} ${isActive ? styles.active : ''}`}
              aria-current={isActive ? 'step' : undefined}
            >
              <span className={styles.circle}>
                {isCompleted ? <CheckIcon size={14} strokeWidth={3} /> : step.id}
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
