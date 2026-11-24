import React from 'react';
import styles from './DonationForm.module.css';
import {
  DONATION_TYPES,
  DONATION_AMOUNTS,
  PADRINO_FREQUENCIES,
  PADRINO_DESCRIPTION,
} from '../../constants/donationOptions.js';
import { MIN_DONATION_AMOUNT } from '../../schemas/donationSchemas.js';
import { CheckIcon, LockIcon } from '../../../../components/ui/Icons.jsx';

/**
 * Formulario interactivo de donación (Paso 1) reutilizado tanto en el Home (/) como en /donar.
 * Recibe el estado y los handlers desde el hook useDonationForm.
 *
 * @param {object}   props
 * @param {string}   [props.title]                - Título del encabezado de la tarjeta
 * @param {string}   [props.subtitle]             - Subtítulo opcional del encabezado
 * @param {string}   [props.ctaLabel]             - Texto personalizado del botón principal
 * @param {number}   [props.columns]              - Columnas en la grilla de montos (4 en Home, 2 en /donar)
 * @param {boolean}  [props.showSecurityNote]     - Muestra la nota de seguridad al pie del formulario
 * @param {string}   [props.idPrefix]             - Prefijo para IDs de accesibilidad
 */
const DonationForm = ({
  title = 'Haz tu donación hoy',
  subtitle = 'Pago seguro en la pasarela y certificado de donación firmado por el revisor fiscal.',
  ctaLabel,
  columns = 4,
  showSecurityNote = false,
  idPrefix = 'donation-form',
  donationType,
  padrinoFrequency = 'monthly',
  selectedAmount,
  isCustomAmount,
  customAmountValue,
  wantsCertificate,
  autoPay = false,
  formattedDisplayAmount,
  amountError,
  onSelectType,
  onSelectFrequency,
  onSelectAmount,
  onSelectCustom,
  onCustomAmountChange,
  onCustomAmountBlur,
  onToggleCertificate,
  onToggleAutoPay,
  onDonate,
  isSubmitting = false,
}) => {
  const hasError = Boolean(amountError);
  const isPadrino = donationType === 'padrino' || donationType === 'monthly';
  const customInputId = `${idPrefix}-custom-amount`;
  const customHintId = `${idPrefix}-custom-hint`;
  const customErrorId = `${idPrefix}-custom-error`;
  const checkboxId = `${idPrefix}-wants-certificate`;

  const gridClassName =
    columns === 2
      ? `${styles.amountGrid} ${styles.amountGridTwoCols}`
      : styles.amountGrid;

  return (
    <div className={styles.card} role="form" aria-label="Formulario de donación">
      {/* Encabezado */}
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {subtitle && <p className={styles.cardSubtitle}>{subtitle}</p>}
      </div>

      {/* Tabs de tipo de donación */}
      <div className={styles.tabsWrapper} role="tablist" aria-label="Tipo de donación">
        {DONATION_TYPES.map((type) => {
          const isSelected =
            donationType === type.id ||
            (type.id === 'padrino' && donationType === 'monthly');
          return (
            <button
              key={type.id}
              role="tab"
              aria-selected={isSelected}
              id={`${idPrefix}-tab-${type.id}`}
              className={`${styles.tab} ${isSelected ? styles.tabActive : ''}`}
              onClick={() => onSelectType(type.id)}
              type="button"
            >
              {type.label}
            </button>
          );
        })}
      </div>

      {/* Pequeña descripción y elección Mensual / Anual cuando está seleccionado Padrino */}
      {isPadrino && (
        <div className={styles.padrinoPanel}>
          <p className={styles.padrinoDescription}>{PADRINO_DESCRIPTION}</p>
          <div
            className={styles.frequencyGroup}
            role="radiogroup"
            aria-label="Frecuencia del aporte de Padrino"
          >
            {PADRINO_FREQUENCIES.map((freq) => {
              const isFreqSelected = padrinoFrequency === freq.id;
              return (
                <button
                  key={freq.id}
                  type="button"
                  role="radio"
                  aria-checked={isFreqSelected}
                  id={`${idPrefix}-freq-${freq.id}`}
                  className={`${styles.frequencyBtn} ${
                    isFreqSelected ? styles.frequencyBtnActive : ''
                  }`}
                  onClick={() => onSelectFrequency?.(freq.id)}
                >
                  {freq.label}
                </button>
              );
            })}
          </div>

          {/* Nota informativa: solo recordatorio por correo (sin cobros automáticos) */}
          <div className={styles.autoPayBox}>
            <p className={styles.autoPayHint}>
              <strong>Sin cobros automáticos:</strong> cuando se acerque tu próximo aporte te
              enviaremos únicamente un correo recordatorio para que realices tu donación cuando lo
              desees.
            </p>
            {/*
            [PAGO AUTOMÁTICO COMENTADO POR REQUERIMIENTO — reservado para uso futuro]
            <div className={styles.autoPayRow}>
              <div className={styles.autoPayLabelGroup}>
                <span className={styles.autoPayLabel}>
                  Pago automático{' '}
                  <span className={styles.autoPayOptionalTag}>(opcional)</span>
                </span>
                <p className={styles.autoPayHint}>
                  {autoPay
                    ? 'Se realizará el aporte automáticamente según tu frecuencia. Podrás desactivarlo en cualquier momento desde tu perfil.'
                    : 'Por defecto solo te enviaremos un correo recordatorio cuando se acerque tu próximo aporte (sin cobros automáticos).'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(autoPay)}
                aria-label="Activar pago automático opcional"
                id={`${idPrefix}-autopay-toggle`}
                className={`${styles.autoPaySwitch} ${
                  autoPay ? styles.autoPaySwitchOn : ''
                }`}
                onClick={onToggleAutoPay}
              >
                <span className={styles.autoPayThumb} />
              </button>
            </div>
            */}
          </div>
        </div>
      )}

      {/* Botones de monto predefinido */}
      <div className={gridClassName} role="group" aria-label="Selecciona un monto">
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
          <span id={customHintId} className={styles.customHint}>
            Monto mínimo: ${MIN_DONATION_AMOUNT.toLocaleString('es-CO')} COP (solo números, sin puntos)
          </span>
          <div
            className={`${styles.customInputWrapper} ${
              hasError ? styles.customInputWrapperError : ''
            }`}
          >
            <span className={styles.currencyPrefix}>$</span>
            <input
              id={customInputId}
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
              aria-describedby={hasError ? `${customHintId} ${customErrorId}` : customHintId}
              aria-errormessage={hasError ? customErrorId : undefined}
            />
          </div>
          {hasError && (
            <div id={customErrorId} className={styles.amountError} role="alert" aria-live="polite">
              <span className={styles.amountErrorIcon} aria-hidden="true">!</span>
              <span>{amountError}</span>
            </div>
          )}
        </div>
      )}

      {/* Checkbox certificado de renta */}
      <label className={styles.checkboxLabel} htmlFor={checkboxId}>
        <input
          id={checkboxId}
          type="checkbox"
          className={styles.checkboxInput}
          checked={wantsCertificate}
          onChange={onToggleCertificate}
        />
        <span
          className={`${styles.checkboxBox} ${wantsCertificate ? styles.checkboxBoxChecked : ''}`}
          aria-hidden="true"
        >
          {wantsCertificate && <CheckIcon size={14} stroke="white" strokeWidth={3} />}
        </span>
        <span className={styles.checkboxText}>
          Quiero certificado de donación para mi declaración de renta.
        </span>
      </label>

      {/* Botón CTA */}
      <button
        id={`${idPrefix}-submit`}
        className={styles.donateBtn}
        onClick={onDonate}
        disabled={isSubmitting}
        type="button"
      >
        {isSubmitting
          ? 'Redirigiendo a Wompi...'
          : ctaLabel || `Donar $${formattedDisplayAmount}`}
      </button>

      {/* Nota de seguridad opcional */}
      {showSecurityNote && (
        <p className={styles.securityNote}>
          <LockIcon size={13} />
          <span>
            Pagas en la pasarela (PSE, tarjeta o Nequi). La fundación no ve ni guarda los datos de tu tarjeta.
          </span>
        </p>
      )}
    </div>
  );
};

export default DonationForm;
