import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './DonarPage.module.css';
import { useDonationForm } from '../hooks/useDonationForm.js';
import { DONATION_TYPES, DONATION_AMOUNTS } from '../constants/donationOptions.js';
import CertificateProcess from '../../../components/CertificateProcess/CertificateProcess.jsx';

/** Ícono de candado */
const LockIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

/** Ícono de check */
const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white"
    strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/**
 * Página completa de donación (/donar).
 * Layout: hero verde con texto e stats a la izquierda y formulario a la derecha,
 * seguido de la sección de proceso del certificado.
 */
const DonarPage = () => {
  const navigate = useNavigate();
  const {
    donationType,
    selectedAmount,
    isCustomAmount,
    customAmountValue,
    wantsCertificate,
    handleSelectType,
    handleSelectAmount,
    handleSelectCustom,
    handleCustomAmountChange,
    handleToggleCertificate,
  } = useDonationForm();

  const handleTabClick = (typeId) => {
    if (typeId === 'inkind') {
      navigate('/donar-en-especie');
      return;
    }
    handleSelectType(typeId);
  };

  const handleContinue = () => {
    const finalAmount = isCustomAmount ? parseInt(customAmountValue, 10) || selectedAmount : selectedAmount;
    navigate('/donar/datos', {
      state: {
        donationType,
        amount: finalAmount,
        wantsCertificate,
      },
    });
  };

  return (
    <main>
      {/* Hero verde */}
      <section className={styles.hero} aria-label="Donación a ASISCO">
        <div className={styles.heroContainer}>
          {/* Columna izquierda: texto e información */}
          <div className={styles.heroContent}>
            <span className={styles.badge}>ASOCIACIÓN DE INTERÉS SOCIAL COMUNITARIO</span>

            <h1 className={styles.heroTitle}>
              Tu aporte sostiene los programas de ASISCO
            </h1>

            <p className={styles.heroDescription}>
              Educación no formal, estimulación temprana y programas deportivos,
              recreativos y culturales para personas con síndrome de Down y sus familias
              en Manizales.
            </p>

            <dl className={styles.statsList}>
              <div className={styles.statItem}>
                <dt className={styles.statValue}>Desde 2004</dt>
                <dd className={styles.statLabel}>Personería jurídica</dd>
              </div>
              <div className={styles.statItem}>
                <dt className={styles.statValue}>Manizales</dt>
                <dd className={styles.statLabel}>Caldas, Colombia</dd>
              </div>
              <div className={styles.statItem}>
                <dt className={styles.statValue}>Certificado</dt>
                <dd className={styles.statLabel}>firmado por el revisor fiscal</dd>
              </div>
            </dl>
          </div>

          {/* Columna derecha: formulario */}
          <div className={styles.formCard} role="form" aria-label="Formulario de donación">
            <h2 className={styles.formTitle}>Haz tu donación</h2>

            {/* Tabs tipo de donación */}
            <div className={styles.tabsWrapper} role="tablist" aria-label="Tipo de donación">
              {DONATION_TYPES.map((type) => (
                <button
                  key={type.id}
                  role="tab"
                  aria-selected={donationType === type.id}
                  id={`donar-tab-${type.id}`}
                  className={`${styles.tab} ${donationType === type.id ? styles.tabActive : ''}`}
                  onClick={() => handleTabClick(type.id)}
                  type="button"
                >
                  {type.label}
                </button>
              ))}
            </div>

            {/* Grid de montos */}
            <div className={styles.amountGrid} role="group" aria-label="Selecciona un monto">
              {DONATION_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  className={`${styles.amountBtn} ${
                    !isCustomAmount && selectedAmount === amount ? styles.amountBtnActive : ''
                  }`}
                  onClick={() => handleSelectAmount(amount)}
                  type="button"
                  aria-pressed={!isCustomAmount && selectedAmount === amount}
                >
                  ${amount.toLocaleString('es-CO')}
                </button>
              ))}
              <button
                className={`${styles.amountBtn} ${isCustomAmount ? styles.amountBtnActive : ''}`}
                onClick={handleSelectCustom}
                type="button"
                aria-pressed={isCustomAmount}
              >
                Otro valor
              </button>
            </div>

            {/* Input monto personalizado */}
            {isCustomAmount && (
              <div className={styles.customInputWrapper}>
                <span className={styles.currencyPrefix}>$</span>
                <input
                  id="donar-custom-amount"
                  type="number"
                  className={styles.customInput}
                  placeholder="Ingresa el monto"
                  value={customAmountValue}
                  onChange={(e) => handleCustomAmountChange(e.target.value)}
                  min="0"
                  autoFocus
                  aria-label="Monto personalizado de donación"
                />
              </div>
            )}

            {/* Checkbox certificado */}
            <label className={styles.checkboxLabel} htmlFor="donar-certificate">
              <span className={`${styles.checkboxBox} ${wantsCertificate ? styles.checkboxBoxChecked : ''}`} aria-hidden="true">
                {wantsCertificate && <CheckIcon />}
              </span>
              <input
                id="donar-certificate"
                type="checkbox"
                className={styles.checkboxInput}
                checked={wantsCertificate}
                onChange={handleToggleCertificate}
              />
              <span className={styles.checkboxText}>
                Quiero certificado de donación para mi declaración de renta.
              </span>
            </label>

            {/* CTA */}
            <button
              id="donar-continuar"
              className={styles.ctaBtn}
              onClick={handleContinue}
              type="button"
            >
              Continuar
            </button>

            {/* Nota de seguridad */}
            <p className={styles.securityNote}>
              <LockIcon />
              Pagas en la pasarela (PSE, tarjeta o Nequi). La fundación no ve ni guarda los datos de tu tarjeta.
            </p>
          </div>
        </div>
      </section>

      {/* Proceso del certificado */}
      <CertificateProcess />
    </main>
  );
};

export default DonarPage;
