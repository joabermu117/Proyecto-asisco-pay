import React from 'react';
import { Link } from 'react-router-dom';
import s from '../../../styles/pageShared.module.css';
import styles from './MisCertificadosPage.module.css';
import { ShieldIcon } from '../../../components/ui/Icons.jsx';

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
                <ShieldIcon size={20} strokeWidth={1.8} />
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
              <div className={styles.actionsRow}>
                <Link to="/donar" className={styles.searchBtn}>
                  Hacer una donación
                </Link>
                <Link to="/" className={styles.resetBtn}>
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
