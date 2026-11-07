import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './PlanPadrinoSection.module.css';
import { PLAN_PADRINO_BENEFITS } from '../../constants/donationOptions.js';
import { CheckIcon } from '../../../../components/ui/Icons.jsx';
import imagenPadrino from '../../../../assets/imagen-padrino.jpg';

/**
 * Sección que presenta el Plan Padrino (donación recurrente mensual o anual).
 * Muestra los beneficios exclusivos del padrino y un CTA diferenciado.
 */
const PlanPadrinoSection = () => {
  const navigate = useNavigate();

  const handleBecomePadrino = () => {
    navigate('/donar', {
      state: {
        donationType: 'padrino',
        padrinoFrequency: 'monthly',
        amount: 100000,
        wantsCertificate: true,
      },
    });
  };

  return (
    <section className={styles.section} id="plan-padrino" aria-label="Plan Padrino — aporte mensual o anual">
      <div className={styles.container}>
        {/* ---- Contenido izquierdo ---- */}
        <div className={styles.content}>
          <span className={styles.badge} role="note">
            COMPROMISO MENSUAL O ANUAL
          </span>

          <h2 className={styles.heading}>
            Conviértete en{' '}
            <span className={styles.headingHighlight}>padrino de ASISCO</span>
          </h2>

          <p className={styles.description}>
            Con un aporte periódico —mensual o anual— sostienes los programas durante todo el año.
            Apoyas a todo el grupo y no a un niño en particular: así cuidamos la imagen y los datos
            de los menores.
          </p>

          <ul className={styles.benefitsList} role="list">
            {PLAN_PADRINO_BENEFITS.map((benefit, index) => (
              <li key={index} className={styles.benefitItem}>
                <span className={styles.checkIcon} aria-hidden="true">
                  <CheckIcon size={12} stroke="white" strokeWidth={3} />
                </span>
                <span className={styles.benefitText}>{benefit}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={handleBecomePadrino}
            className={styles.ctaBtn}
            id="btn-quiero-ser-padrino"
          >
            Quiero ser padrino →
          </button>
        </div>

        <div className={styles.imageCard}>
          <img
            src={imagenPadrino}
            alt="Participantes de ASISCO reunidos durante una actividad al aire libre"
          />
        </div>
      </div>
    </section>
  );
};

export default PlanPadrinoSection;
