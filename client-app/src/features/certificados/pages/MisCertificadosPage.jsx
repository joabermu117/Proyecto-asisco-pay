import React from 'react';
import { Link } from 'react-router-dom';
import s from '../../../styles/pageShared.module.css';
import styles from './MisCertificadosPage.module.css';

const ShieldIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

/**
 * Página "Mis certificados" (/mis-certificados).
 * Requiere autenticación para consultar donaciones históricas y certificados tributarios.
 */
const MisCertificadosPage = () => {
  return (
    <>
      {/* Hero */}
      <div className={s.pageHero}>
        <div className={s.pageHeroContainer}>
          <span className={s.heroBadge}>CERTIFICADOS DE DONACIÓN</span>
          <h1 className={s.heroTitle}>Mis certificados</h1>
          <p className={s.heroDescription}>
            Consulta y descarga tus certificados de donación firmados por el revisor fiscal de
            ASISCO, válidos para tu declaración de renta ante la DIAN.
          </p>
        </div>
      </div>

      {/* Aviso de inicio de sesión requerido para usuarios anónimos */}
      <div className={s.section}>
        <div className={s.container}>
          <div className={styles.searchCard}>
            <div className={styles.searchHeader}>
              <div className={styles.shieldIcon}>
                <ShieldIcon />
              </div>
              <div>
                <h2 className={styles.searchTitle}>Inicia sesión para consultar tus certificados</h2>
                <p className={styles.searchSubtitle}>
                  Por seguridad y protección de tus datos personales, el historial de donaciones y
                  la descarga de certificados tributarios están disponibles únicamente para usuarios
                  que han iniciado sesión.
                </p>
              </div>
            </div>

            <div className={styles.results}>
              <p className={styles.noResultsHint}>
                Recuerda que al realizar una donación sin iniciar sesión puedes descargar tu{' '}
                <strong>comprobante de pago inmediato</strong> directamente al finalizar el proceso,
                y recibirás tu certificado tributario firmado en tu correo electrónico registrado.
              </p>
              <div style={{ marginTop: '20px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <Link to="/donar" className={styles.searchBtn} style={{ textDecoration: 'none' }}>
                  Hacer una donación
                </Link>
                <Link to="/" className={styles.resetBtn} style={{ textDecoration: 'none' }}>
                  Volver al inicio
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default MisCertificadosPage;
