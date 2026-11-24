import React from "react";
import {
  BabyIcon,
  BookIcon,
  GiftIcon,
  PaletteIcon,
  SportIcon,
  UsersIcon,
} from "../../../../components/ui/Icons.jsx";
import { useFundraisingProgress } from "../../services/donationsStorage.js";
import styles from "./ImpactoSection.module.css";

/**
 * Sección de impacto y transparencia.
 * Muestra "Tu aporte logró..." (3 logros) y "¿En qué se invierte tu donación?" (4 áreas + meta de recaudación).
 */
const ImpactoSection = () => {
  const {
    formattedGoal,
    formattedRecaudado,
    percentage,
    clampedPercentage,
    currentYear,
    initiatives,
    hasActiveInitiatives,
  } = useFundraisingProgress();

  return (
    <section aria-label="Impacto y transparencia">
      {/* 1. Tu aporte logró */}
      <div className={styles.achievementsSection}>
        <div className={styles.container}>
          <span className={styles.pillBadge} role="note">
            CIFRAS POR CONFIRMAR CON LA FUNDACIÓN
          </span>

          <h2 className={styles.achievementsTitle}>Tu aporte logró…</h2>

          <div className={styles.cardsGrid3}>
            {/* Card 1 */}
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
                <strong>$50.000</strong> compraron materiales de estimulación
                para una semana de trabajo en casa.
              </p>
              <span className={`${styles.cardTag} ${styles.tagGreen}`}>
                • «niños beneficiados este mes»
              </span>
            </article>

            {/* Card 2 */}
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
                <strong>Los padrinos de este mes</strong> renovaron los insumos
                del taller de arte y autonomía.
              </p>
              <span className={`${styles.cardTag} ${styles.tagOrange}`}>
                • «padrinos activos»
              </span>
            </article>

            {/* Card 3 */}
            <article
              className={`${styles.achievementCard} ${styles.achievementCardGreen}`}
            >
              <div
                className={`${styles.cardIconCircle} ${styles.iconGreen}`}
                aria-hidden="true"
              >
                <GiftIcon size={22} strokeWidth={2} />
              </div>
              <p className={styles.achievementText}>
                <strong>Una donación en especie</strong> de 20 colchones llegó a
                las familias damnificadas por el terremoto de agosto.
              </p>
              <span className={`${styles.cardTag} ${styles.tagGreen}`}>
                • Certificado 012-2026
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

          {/* Box de Meta de Recaudación: se alimenta de las iniciativas activas (BD) */}
          {hasActiveInitiatives && (
            <div className={styles.goalCard}>
              <div className={styles.goalInfo}>
                <p className={styles.goalSubtitle}>
                  {initiatives.map((i) => i.titulo).join(" · ")}
                </p>{" "}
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
