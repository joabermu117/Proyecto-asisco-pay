import React from 'react';
import styles from './DonationForm.module.css';
import { DONATION_TYPES, DONATION_AMOUNTS } from '../../constants/donationOptions.js';

/**
 * Formulario interactivo de donación.
 * Recibe el estado y los handlers desde el hook useDonationForm a través de DonationSection.
 *
 * @param {string}   donationType          - Tipo de donación activo ('once' | 'monthly' | 'inkind')
 * @param {number}   selectedAmount        - Monto predefinido seleccionado
 * @param {boolean}  isCustomAmount        - Si el usuario eligió "Otro valor"
 * @param {string}   customAmountValue     - Valor numérico del input personalizado
 * @param {boolean}  wantsCertificate      - Si el usuario quiere certificado de renta
 * @param {string}   formattedDisplayAmount - Monto formateado para mostrar en el CTA
 * @param {Function} onSelectType          - Handler para cambiar el tipo de donación
 * @param {Function} onSelectAmount        - Handler para seleccionar un monto predefinido
 * @param {Function} onSelectCustom        - Handler para activar el input personalizado
 * @param {Function} onCustomAmountChange  - Handler para actualizar el monto personalizado
 * @param {Function} onToggleCertificate   - Handler para el checkbox
 * @param {Function} onDonate              - Handler del botón CTA
 */
const DonationForm = ({
  donationType,
  selectedAmount,
  isCustomAmount,
  customAmountValue,
  wantsCertificate,
  formattedDisplayAmount,
  onSelectType,
  onSelectAmount,
  onSelectCustom,
  onCustomAmountChange,
  onToggleCertificate,
  onDonate,
}) => {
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
        <div className={styles.customInputWrapper}>
          <span className={styles.currencyPrefix}>$</span>
          <input
            id="custom-amount-input"
            type="number"
            className={styles.customInput}
            placeholder="Ingresa el monto"
            value={customAmountValue}
            onChange={(e) => onCustomAmountChange(e.target.value)}
            min="0"
            autoFocus
            aria-label="Monto personalizado de donación"
          />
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
