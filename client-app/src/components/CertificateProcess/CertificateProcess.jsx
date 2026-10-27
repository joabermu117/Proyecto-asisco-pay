import React from 'react';
import styles from './CertificateProcess.module.css';
import { CERTIFICATE_STEPS } from '../../features/donations/constants/donationOptions.js';

/** Íconos SVG para cada paso del certificado */
const StepIcons = {
  document: () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  ),
  pen: () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  ),
  mail: () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  ),
};

/**
 * Sección con los 3 pasos para recibir el certificado de donación.
 */
const CertificateProcess = () => {
  return (
    <section className={styles.section} aria-labelledby="cert-process-title">
      <div className={styles.container}>
        <h2 className={styles.title} id="cert-process-title">
          Así recibes tu certificado de donación
        </h2>

        <div className={styles.grid}>
          {CERTIFICATE_STEPS.map((step) => {
            const Icon = StepIcons[step.icon];
            return (
              <article key={step.id} className={styles.card}>
                <div className={styles.iconWrapper} aria-hidden="true">
                  {Icon && <Icon />}
                </div>
                <h3 className={styles.cardTitle}>{step.title}</h3>
                <p className={styles.cardDescription}>{step.description}</p>
              </article>
            );
          })}
        </div>

        <p className={styles.inkindNote}>
          Las donaciones en especie (colchones, útiles, alimentos) también reciben certificado,
          con la descripción de lo entregado.
        </p>
      </div>
    </section>
  );
};

export default CertificateProcess;
