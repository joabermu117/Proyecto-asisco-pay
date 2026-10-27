import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import s from '../../../styles/pageShared.module.css';
import styles from './MisCertificadosPage.module.css';

const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const DownloadIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

const ShieldIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

/**
 * Página "Mis certificados" (/mis-certificados).
 * Permite buscar los certificados de donación por número de documento.
 */
const MisCertificadosPage = () => {
  const [docNumber, setDocNumber] = useState('');
  const [searched, setSearched] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    if (docNumber.trim()) setSearched(true);
  };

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

      {/* Buscador */}
      <div className={s.section}>
        <div className={s.container}>
          <div className={styles.searchCard}>
            <div className={styles.searchHeader}>
              <div className={styles.shieldIcon}>
                <ShieldIcon />
              </div>
              <div>
                <h2 className={styles.searchTitle}>Busca por número de documento</h2>
                <p className={styles.searchSubtitle}>
                  Ingresa el número tal como lo registraste al hacer tu donación.
                </p>
              </div>
            </div>

            <form className={styles.searchForm} onSubmit={handleSearch}>
              <div className={styles.inputWrapper}>
                <SearchIcon />
                <input
                  type="text"
                  className={styles.searchInput}
                  placeholder="Ej: 1234567890"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value.replace(/\D/g, ''))}
                  aria-label="Número de documento de identidad"
                  maxLength={12}
                />
              </div>
              <button type="submit" className={styles.searchBtn}>
                Buscar certificados
              </button>
            </form>

            {/* Estado: sin búsqueda */}
            {!searched && (
              <p className={styles.hint}>
                ✦ El certificado es emitido dentro de los 5 días hábiles siguientes a la donación.
              </p>
            )}

            {/* Estado: búsqueda sin resultados (placeholder — requiere backend) */}
            {searched && (
              <div className={styles.results}>
                <p className={styles.noResults}>
                  No encontramos certificados para el documento <strong>{docNumber}</strong>.
                </p>
                <p className={styles.noResultsHint}>
                  Si realizaste una donación recientemente, puede tomar hasta 5 días hábiles en
                  aparecer. También puedes escribirnos a{' '}
                  <a href="mailto:asisco.triunfos@gmail.com" className={styles.emailLink}>
                    asisco.triunfos@gmail.com
                  </a>
                  .
                </p>
                <button
                  type="button"
                  className={styles.resetBtn}
                  onClick={() => { setSearched(false); setDocNumber(''); }}
                >
                  Buscar otro documento
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Info sobre certificados */}
      <div className={s.sectionAlt}>
        <div className={s.container}>
          <h2 className={s.sectionTitle}>¿Para qué sirve el certificado?</h2>
          <div className={s.grid3}>
            {[
              {
                title: 'Deducción de renta',
                desc: 'Las donaciones a entidades del Régimen Tributario Especial son deducibles hasta el 25% de la renta líquida.',
              },
              {
                title: 'Firmado por revisor fiscal',
                desc: 'Cada certificado lleva la firma del revisor fiscal y el NIT de ASISCO (830.500.388-9), requisitos de la DIAN.',
              },
              {
                title: 'En formato PDF',
                desc: 'Lo recibes en tu correo electrónico y también puedes descargarlo desde esta página en cualquier momento.',
              },
            ].map(({ title, desc }) => (
              <div key={title} className={s.card}>
                <h3 className={s.cardTitle}>{title}</h3>
                <p className={s.cardDesc}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className={s.ctaBanner}>
        <div className={s.container}>
          <h2 className={s.ctaBannerTitle}>¿Aún no has donado?</h2>
          <p className={s.ctaBannerDesc}>
            Haz tu primera donación y recibe tu certificado automáticamente.
          </p>
          <Link to="/" className={s.ctaBtn}>
            Hacer una donación →
          </Link>
        </div>
      </div>
    </>
  );
};

export default MisCertificadosPage;
