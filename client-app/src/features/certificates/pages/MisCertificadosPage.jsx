import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import s from '../../../styles/pageShared.module.css';
import styles from './MisCertificadosPage.module.css';
import { ShieldIcon, CertificateIcon, CheckCircleIcon } from '../../../components/ui/Icons.jsx';
import { useAuth } from '../../auth/context/AuthContext.jsx';

/**
 * Página "Mis certificados" (/mis-certificados).
 * Integrada con AuthContext: si el usuario está autenticado, permite ir directamente a /mi-cuenta?tab=certificados
 * o redirige automáticamente; si es anónimo, invita a iniciar sesión o activar su cuenta.
 */
const MisCertificadosPage = () => {
  const { isAuthenticated, donor, user, isLoading } = useAuth();
  const displayName = donor?.nombre_razon_social || user?.nombre || 'Donante';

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

      <div className={s.section}>
        <div className={s.container}>
          {isAuthenticated ? (
            <div className={styles.searchCard}>
              <div className={styles.searchHeader}>
                <div className={styles.shieldIcon} style={{ backgroundColor: 'var(--color-primary-light)' }}>
                  <CertificateIcon size={20} strokeWidth={1.8} />
                </div>
                <div>
                  <h2 className={styles.searchTitle}>¡Bienvenido, {displayName}!</h2>
                  <p className={styles.searchSubtitle}>
                    Tienes una sesión activa. Todos tus certificados tributarios oficiales y comprobantes
                    de pago están centralizados en tu portal de Donante.
                  </p>
                </div>
              </div>

              <div className={styles.results}>
                <p className={styles.noResultsHint}>
                  Accede a la pestaña de certificados en Mi Cuenta para consultar el consecutivo,
                  estado de firma por el revisor fiscal y descargar los archivos PDF.
                </p>
                <div className={styles.actionsRow}>
                  <Link to="/mi-cuenta?tab=certificados" className={styles.searchBtn}>
                    Ver mis certificados en Mi Cuenta
                  </Link>
                  <Link to="/" className={styles.resetBtn}>
                    Volver al inicio
                  </Link>
                </div>
              </div>
            </div>
          ) : (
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
                  Si ya realizaste aportes previos o perteneces al Plan Padrino, puedes activar tu cuenta
                  en segundos eligiendo tu contraseña para acceder a todos tus certificados emitidos.
                </p>
                <div className={styles.actionsRow}>
                  <Link to="/iniciar-sesion" className={styles.searchBtn}>
                    Iniciar sesión
                  </Link>
                  <Link
                    to="/iniciar-sesion?mode=activate"
                    className={styles.resetBtn}
                    style={{ borderColor: 'var(--color-primary)', color: 'var(--color-primary)' }}
                  >
                    Activar mi cuenta
                  </Link>
                  <Link to="/donar" className={styles.resetBtn}>
                    Hacer una donación
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default MisCertificadosPage;
