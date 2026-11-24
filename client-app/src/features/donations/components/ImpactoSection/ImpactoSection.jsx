import React, { useEffect, useState } from 'react';
import {
  BabyIcon,
  BookIcon,
  PaletteIcon,
  SportIcon,
  UsersIcon,
} from '../../../../components/ui/Icons.jsx';
import {
  formatCopCurrency,
  useFundraisingProgress,
} from '../../services/donationsStorage.js';
import { fetchPublicImpact } from '../../services/donationApi.js';
import styles from './ImpactoSection.module.css';

function parsePublicImpact(data) {
  if (!data || typeof data !== 'object') {
    return { approvedDonations: 0, totalAmount: 0, activeSponsors: 0 };
  }

  const approvedDonations = Number(
    data.approvedDonationsCount ??
      data.donacionesAprobadas ??
      data.donaciones_aprobadas ??
      data.totalDonacionesAprobadas ??
      data.totalDonations ??
      0
  );
  const totalAmount = Number(
    data.totalApprovedAmount ??
      data.totalRecaudado ??
      data.monto_total_aprobado ??
      data.totalAmount ??
      0
  );
  const activeSponsors = Number(
    data.activeSponsorsCount ??
      data.padrinosActivos ??
      data.padrinos_activos ??
      data.suscripcionesActivas ??
      0
  );

  return {
    approvedDonations: Number.isFinite(approvedDonations) ? approvedDonations : 0,
    totalAmount: Number.isFinite(totalAmount) ? totalAmount : 0,
    activeSponsors: Number.isFinite(activeSponsors) ? activeSponsors : 0,
  };
}

/**
 * Sección de impacto y transparencia.
 * Muestra "Tu aporte logró..." (cifras reales de impacto + historia institucional de ASISCO UP)
 * y "¿En qué se invierte tu donación?" (4 áreas + meta de recaudación).
 */
const ImpactoSection = () => {
  const {
    formattedGoal,
    formattedRecaudado,
    percentage,
    clampedPercentage,
    initiatives,
    hasActiveInitiatives,
  } = useFundraisingProgress();

  const [impact, setImpact] = useState({
    approvedDonations: 0,
    totalAmount: 0,
    activeSponsors: 0,
  });

  useEffect(() => {
    let isMounted = true;
    fetchPublicImpact()
      .then((data) => {
        if (isMounted) {
          setImpact(parsePublicImpact(data));
        }
      })
      .catch(() => {
        // Fallback institucional limpio cuando el servicio no responde
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const hasApprovedDonations = impact.approvedDonations > 0;
  const hasActiveSponsors = impact.activeSponsors > 0;

  return (
    <section aria-label="Impacto y transparencia">
      {/* 1. Tu aporte logró */}
      <div className={styles.achievementsSection}>
        <div className={styles.container}>
          <h2 className={styles.achievementsTitle}>Tu aporte logró…</h2>

          <div className={styles.cardsGrid3}>
            {/* Card 1: Donaciones aprobadas reales */}
            <article
              className={`${styles.achievementCard} ${styles.achievementCardGreen}`}
            >
              <div
                className={`${styles.cardIconCircle} ${styles.iconGreen}`}
                aria-hidden="true"
              >
                <BookIcon size={22} />
              </div>
              <p className={styles.achievementText}>
                {hasApprovedDonations ? (
                  <>
                    <strong>
                      {impact.approvedDonations}{' '}
                      {impact.approvedDonations === 1
                        ? 'donación aprobada'
                        : 'donaciones aprobadas'}
                    </strong>{' '}
                    {impact.totalAmount > 0
                      ? `(${formatCopCurrency(impact.totalAmount)} COP) han respaldado los procesos de estimulación temprana y educación no formal.`
                      : 'han respaldado los procesos de estimulación temprana y educación no formal en nuestra sede.'}
                  </>
                ) : (
                  <>
                    <strong>Cada donación aprobada</strong> respalda los materiales
                    pedagógicos y las sesiones de estimulación temprana para las
                    familias que acompañamos en Manizales.
                  </>
                )}
              </p>
              <span className={`${styles.cardTag} ${styles.tagGreen}`}>
                {hasApprovedDonations
                  ? `• ${impact.approvedDonations} ${
                      impact.approvedDonations === 1 ? 'aporte verificado' : 'aportes verificados'
                    }`
                  : '• Educación y estimulación temprana'}
              </span>
            </article>

            {/* Card 2: Padrinos activos reales */}
            <article
              className={`${styles.achievementCard} ${styles.achievementCardOrange}`}
            >
              <div
                className={`${styles.cardIconCircle} ${styles.iconOrange}`}
                aria-hidden="true"
              >
                <UsersIcon size={22} strokeWidth={2} />
              </div>
              <p className={styles.achievementText}>
                {hasActiveSponsors ? (
                  <>
                    <strong>
                      {impact.activeSponsors}{' '}
                      {impact.activeSponsors === 1 ? 'padrino activo' : 'padrinos activos'}
                    </strong>{' '}
                    sostienen de forma continua los insumos y el acompañamiento de
                    nuestros talleres de autonomía y desarrollo integral.
                  </>
                ) : (
                  <>
                    <strong>Nuestros padrinos solidarios</strong> dan continuidad a
                    los talleres de autonomía, formación y acompañamiento familiar
                    durante todo el año.
                  </>
                )}
              </p>
              <span className={`${styles.cardTag} ${styles.tagOrange}`}>
                {hasActiveSponsors
                  ? `• ${impact.activeSponsors} ${
                      impact.activeSponsors === 1 ? 'padrino activo' : 'padrinos activos'
                    }`
                  : '• Plan Padrino ASISCO UP'}
              </span>
            </article>

            {/* Card 3: Historia institucional real de ASISCO UP en Manizales */}
            <article
              className={`${styles.achievementCard} ${styles.achievementCardGreen}`}
            >
              <div
                className={`${styles.cardIconCircle} ${styles.iconGreen}`}
                aria-hidden="true"
              >
                <PaletteIcon size={22} strokeWidth={2} />
              </div>
              <p className={styles.achievementText}>
                <strong>En nuestros talleres de danza, arte y acompañamiento juvenil</strong>{' '}
                en Manizales, niños, jóvenes y adultos con síndrome de Down fortalecen
                su expresión artística, su confianza y su participación en comunidad.
              </p>
              <span className={`${styles.cardTag} ${styles.tagGreen}`}>
                • Fundación ASISCO UP · Manizales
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
              <h2 className={styles.investmentTitle}>
                ¿En qué se invierte tu donación?
              </h2>
            </div>
            <p className={styles.investmentDesc}>
              En los programas sociales que la asociación desarrolla en
              Manizales. La distribución exacta de los recursos la publica la
              fundación en su informe anual.
            </p>
          </div>

          <div className={styles.categoriesGrid}>
            <article
              className={`${styles.categoryCard} ${styles.categoryTeal}`}
            >
              <div className={styles.categoryIconWrapper} aria-hidden="true">
                <BookIcon size={22} />
              </div>
              <h3 className={styles.categoryTitle}>Educación no formal</h3>
              <p className={styles.categoryText}>
                Lectura, escritura, matemáticas funcionales y habilidades para
                la vida diaria.
              </p>
            </article>

            <article
              className={`${styles.categoryCard} ${styles.categoryOrange}`}
            >
              <div className={styles.categoryIconWrapper} aria-hidden="true">
                <BabyIcon size={22} />
              </div>
              <h3 className={styles.categoryTitle}>Estimulación temprana</h3>
              <p className={styles.categoryText}>
                Acompañamiento a personas con síndrome de Down y orientación a
                sus familias.
              </p>
            </article>

            <article
              className={`${styles.categoryCard} ${styles.categoryTeal}`}
            >
              <div className={styles.categoryIconWrapper} aria-hidden="true">
                <SportIcon size={22} />
              </div>
              <h3 className={styles.categoryTitle}>Deporte y recreación</h3>
              <p className={styles.categoryText}>
                Actividad física adaptada, juego y salidas recreativas.
              </p>
            </article>

            <article
              className={`${styles.categoryCard} ${styles.categoryOrange}`}
            >
              <div className={styles.categoryIconWrapper} aria-hidden="true">
                <PaletteIcon size={22} />
              </div>
              <h3 className={styles.categoryTitle}>Arte y cultura</h3>
              <p className={styles.categoryText}>
                Danza, música y artes plásticas para expresarse y participar.
              </p>
            </article>
          </div>

          {/* Box de Meta de Recaudación: se alimenta de las iniciativas activas */}
          {hasActiveInitiatives && (
            <div className={styles.goalCard}>
              <div className={styles.goalInfo}>
                <p className={styles.goalSubtitle}>
                  {initiatives.map((i) => i.titulo).join(' · ')}
                </p>{' '}
                <h3 className={styles.goalTitle}>
                  {formattedRecaudado} de {formattedGoal}
                </h3>
              </div>

              <div className={styles.goalProgressWrapper}>
                <div
                  className={styles.progressBarTrack}
                  role="progressbar"
                  aria-valuenow={clampedPercentage}
                  aria-valuemin="0"
                  aria-valuemax="100"
                >
                  <div
                    className={styles.progressBarFill}
                    style={{ width: `${clampedPercentage}%` }}
                  />
                </div>
                <span className={styles.progressLabel}>
                  {percentage}% de avance
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default ImpactoSection;
