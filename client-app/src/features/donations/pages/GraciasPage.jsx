import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import styles from './GraciasPage.module.css';

/** Ícono de check para comprobante */
const CheckIcon = ({ size = 28, strokeWidth = 3 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/**
 * Página de confirmación y agradecimiento (/donar/gracias).
 * Muestra el comprobante de donación y el estado del certificado.
 */
const GraciasPage = () => {
  const location = useLocation();
  const data = location.state || {
    fullName: 'Laura',
    amount: 100000,
    donationType: 'Donación única',
    email: 'laura.gomez@correo.com',
    docNumber: '1.053.826.441',
    wantsCertificate: true,
  };

  const firstName = data.fullName.split(' ')[0] || 'Donante';
  const formattedAmount = Number(data.amount || 100000).toLocaleString('es-CO');

  const handleDownload = () => {
    alert(`Descargando comprobante ASC-2026-0412 en formato PDF...`);
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.card}>
          {/* Círculo verde de éxito */}
          <div className={styles.successCircle} aria-hidden="true">
            <CheckIcon size={32} />
          </div>

          <h1 className={styles.title}>Gracias, {firstName}</h1>
          <p className={styles.subtitle}>
            Recibimos tu donación de ${formattedAmount}.
          </p>

          {/* Comprobante de pago */}
          <div className={styles.receiptBox}>
            <p className={styles.receiptHeading}>Comprobante de pago</p>
            <div className={styles.receiptTable}>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Número</span>
                <span className={styles.receiptValue}>ASC-2026-0412</span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Fecha</span>
                <span className={styles.receiptValue}>12 de octubre de 2026</span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Tipo</span>
                <span className={styles.receiptValue}>{data.donationType}</span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Medio de pago</span>
                <span className={styles.receiptValue}>PSE</span>
              </div>
              <div className={styles.receiptRow}>
                <span className={styles.receiptLabel}>Valor</span>
                <span className={styles.receiptValue}>${formattedAmount}</span>
              </div>
            </div>
          </div>

          {/* Tracker del certificado */}
          {data.wantsCertificate !== false && (
            <div className={styles.trackerSection}>
              <h2 className={styles.trackerTitle}>Tu certificado de donación</h2>
              <div className={styles.trackerList}>
                <div className={styles.trackerItem}>
                  <div className={`${styles.trackerIcon} ${styles.trackerIconDone}`} aria-hidden="true">
                    <CheckIcon size={14} strokeWidth={3} />
                  </div>
                  <div className={styles.trackerContent}>
                    <p className={styles.trackerStepTitle}>Solicitado</p>
                    <p className={styles.trackerStepDesc}>
                      Hoy, con tu documento {data.docNumber}
                    </p>
                  </div>
                </div>

                <div className={styles.trackerItem}>
                  <div className={`${styles.trackerIcon} ${styles.trackerIconActive}`} aria-hidden="true" />
                  <div className={styles.trackerContent}>
                    <p className={styles.trackerStepTitle}>En firma del revisor fiscal</p>
                    <p className={styles.trackerStepDesc}>
                      Te avisamos por correo cuando esté firmado.
                    </p>
                  </div>
                </div>

                <div className={styles.trackerItem}>
                  <div className={`${styles.trackerIcon} ${styles.trackerIconPending}`} aria-hidden="true" />
                  <div className={styles.trackerContent}>
                    <p className={styles.trackerStepTitle}>Enviado a {data.email}</p>
                    <p className={styles.trackerStepDesc}>
                      En PDF, con número consecutivo.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Banner informativo naranja */}
          <div className={styles.infoBanner}>
            El comprobante confirma el pago. El documento para tu declaración de renta es el
            certificado de donación.
          </div>

          {/* Botón de descarga y link volver */}
          <button
            type="button"
            onClick={handleDownload}
            className={styles.downloadBtn}
          >
            Descargar comprobante
          </button>

          <Link to="/" className={styles.homeLink}>
            Volver al inicio
          </Link>
        </div>
      </div>
    </main>
  );
};

export default GraciasPage;
