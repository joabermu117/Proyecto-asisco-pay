import React from 'react';
import styles from './DonationForm.module.css';
import { DONATION_TYPES, DONATION_AMOUNTS } from '../../constants/donationOptions.js';
import { MIN_DONATION_AMOUNT } from '../../schemas/donationSchemas.js';

/**
 * Formulario interactivo de donación (Paso 1).
 * Recibe el estado y los handlers desde el hook useDonationForm.
 */
const DonationForm = ({
  donationType,
  selectedAmount,
  isCustomAmount,
  customAmountValue,
  wantsCertificate,
  formattedDisplayAmount,
  amountError,
  onSelectType,
  onSelectAmount,
  onSelectCustom,
  onCustomAmountChange,
  onCustomAmountBlur,
  onToggleCertificate,
  onDonate,
}) => {
  const hasError = Boolean(amountError);

  return (
    <div className={styles.card} role="form" aria-label="Formulario de donación">
      {/* Encabezado */}
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>Haz tu donación hoy</h2>
        <p className={styles.cardSubtitle}>
          Pago seguro en la pasarela y certificado de donación firmado por el revisor fiscal.
        </p>
      </div>

      {/* Tabs de tipo de donación */}
      <div className={styles.tabsWrapper} role="tablist" aria-label="Tipo de donación">
        {DONATION_TYPES.map((type) => (
          <button
            key={type.id}
            role="tab"
            aria-selected={donationType === type.id}
            id={`tab-${type.id}`}
            className={`${styles.tab} ${donationType === type.id ? styles.tabActive : ''}`}
            onClick={() => onSelectType(type.id)}
            type="button"
          >
            {type.label}
          </button>
        ))}
      </div>

      {/* Botones de monto predefinido */}
      <div className={styles.amountGrid} role="group" aria-label="Selecciona un monto">
        {DONATION_AMOUNTS.map((amount) => (
          <button
            key={amount}
            className={`${styles.amountBtn} ${
              !isCustomAmount && selectedAmount === amount ? styles.amountBtnActive : ''
            }`}
            onClick={() => onSelectAmount(amount)}
            type="button"
            aria-pressed={!isCustomAmount && selectedAmount === amount}
          >
            ${amount.toLocaleString('es-CO')}
          </button>
        ))}
        <button
          className={`${styles.amountBtn} ${isCustomAmount ? styles.amountBtnActive : ''}`}
          onClick={onSelectCustom}
          type="button"
          aria-pressed={isCustomAmount}
        >
          Otro valor
        </button>
      </div>

      {/* Input de monto personalizado — visible solo cuando se elige "Otro valor" */}
      {isCustomAmount && (
        <div className={styles.customFieldBlock}>
          <span id="custom-amount-hint" className={styles.customHint}>
            Monto mínimo: ${MIN_DONATION_AMOUNT.toLocaleString('es-CO')} COP (solo números, sin puntos)
          </span>
          <div
            className={`${styles.customInputWrapper} ${
              hasError ? styles.customInputWrapperError : ''
            }`}
          >
            <span className={styles.currencyPrefix}>$</span>
            <input
              id="custom-amount-input"
              type="text"
              inputMode="numeric"
              className={styles.customInput}
              placeholder="Ej: 75000"
              value={customAmountValue}
              onChange={(e) => onCustomAmountChange(e.target.value)}
              onBlur={onCustomAmountBlur}
              autoFocus
              aria-label="Monto personalizado de donación"
              aria-invalid={hasError ? 'true' : 'false'}
              aria-describedby={hasError ? 'custom-amount-hint custom-amount-error' : 'custom-amount-hint'}
              aria-errormessage={hasError ? 'custom-amount-error' : undefined}
            />
          </div>
          {hasError && (
            <div id="custom-amount-error" className={styles.amountError} role="alert" aria-live="polite">
              <span className={styles.amountErrorIcon} aria-hidden="true">!</span>
              <span>{amountError}</span>
            </div>
          )}
        </div>
      )}

      {/* Checkbox certificado de renta */}
      <label className={styles.checkboxLabel} htmlFor="wants-certificate">
        <input
          id="wants-certificate"
          type="checkbox"
          className={styles.checkboxInput}
          checked={wantsCertificate}
          onChange={onToggleCertificate}
        />
        <span className={styles.checkboxText}>
          Quiero certificado de donación para mi declaración de renta.
        </span>
      </label>

      {/* Botón CTA */}
      <button
        id="btn-donar"
        className={styles.donateBtn}
        onClick={onDonate}
        type="button"
      >
        Donar ${formattedDisplayAmount}
      </button>
    </div>
  );
};

export default DonationForm;
