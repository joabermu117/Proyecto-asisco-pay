import React from 'react';
import styles from './CertificateProcess.module.css';
import { CERTIFICATE_STEPS } from '../../features/donations/constants/donationOptions.js';
import {
  DocumentStepIcon,
  PenStepIcon,
  MailStepIcon,
} from '../ui/Icons.jsx';

/** Mapa de íconos SVG para cada paso del certificado */
const STEP_ICONS = {
  document: DocumentStepIcon,
  pen: PenStepIcon,
  mail: MailStepIcon,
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
            const Icon = STEP_ICONS[step.icon];
            return (
              <article key={step.id} className={styles.card}>
                <div className={styles.iconWrapper} aria-hidden="true">
                  {Icon && <Icon size={24} />}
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
