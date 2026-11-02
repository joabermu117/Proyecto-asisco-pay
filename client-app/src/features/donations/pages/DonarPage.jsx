import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import styles from './DonarPage.module.css';
import { useDonationForm } from '../hooks/useDonationForm.js';
import { DONATION_TYPES, DONATION_AMOUNTS } from '../constants/donationOptions.js';
import { MIN_DONATION_AMOUNT } from '../schemas/donationSchemas.js';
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
 * Restaura el estado previo si el usuario vuelve desde /donar/datos
 * y valida el monto con Zod antes de continuar.
 */
const DonarPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const incomingState = location.state || {};

  const {
    donationType,
    selectedAmount,
    isCustomAmount,
    customAmountValue,
    wantsCertificate,
    amountError,
    handleSelectType,
    handleSelectAmount,
    handleSelectCustom,
    handleCustomAmountChange,
    handleCustomAmountBlur,
    handleToggleCertificate,
    validateStep,
  } = useDonationForm(incomingState);

  const hasError = Boolean(amountError);

  const handleTabClick = (typeId) => {
    if (typeId === 'inkind') {
      navigate('/donar-en-especie');
      return;
    }
    handleSelectType(typeId);
  };

  const handleContinue = () => {
    const validation = validateStep();
    if (!validation.isValid) {
      return;
    }

    navigate('/donar/datos', {
      state: {
        ...validation.data,
        donorDraft: incomingState.donorDraft || undefined,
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
              <div className={styles.customFieldBlock}>
                <span id="donar-custom-hint" className={styles.customHint}>
                  Monto mínimo: ${MIN_DONATION_AMOUNT.toLocaleString('es-CO')} COP (solo números, sin puntos)
                </span>
                <div
                  className={`${styles.customInputWrapper} ${
                    hasError ? styles.customInputWrapperError : ''
                  }`}
                >
                  <span className={styles.currencyPrefix}>$</span>
                  <input
                    id="donar-custom-amount"
                    type="text"
                    inputMode="numeric"
                    className={styles.customInput}
                    placeholder="Ej: 75000"
                    value={customAmountValue}
                    onChange={(e) => handleCustomAmountChange(e.target.value)}
                    onBlur={handleCustomAmountBlur}
                    autoFocus
                    aria-label="Monto personalizado de donación"
                    aria-invalid={hasError ? 'true' : 'false'}
                    aria-describedby={hasError ? 'donar-custom-hint donar-custom-error' : 'donar-custom-hint'}
                    aria-errormessage={hasError ? 'donar-custom-error' : undefined}
                  />
                </div>
                {hasError && (
                  <div id="donar-custom-error" className={styles.amountError} role="alert" aria-live="polite">
                    <span className={styles.amountErrorIcon} aria-hidden="true">!</span>
                    <span>{amountError}</span>
                  </div>
                )}
              </div>
            )}

            {/* Checkbox certificado */}
            <label className={styles.checkboxLabel} htmlFor="donar-certificate">
              <input
                id="donar-certificate"
                type="checkbox"
                className={styles.checkboxInput}
                checked={wantsCertificate}
                onChange={handleToggleCertificate}
              />
              <span className={`${styles.checkboxBox} ${wantsCertificate ? styles.checkboxBoxChecked : ''}`} aria-hidden="true">
                {wantsCertificate && <CheckIcon />}
              </span>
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
