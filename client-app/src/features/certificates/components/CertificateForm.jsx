import React from 'react';
import Button from '../../../components/ui/Button.jsx';
import { ChevronDownIcon } from '../../../components/ui/Icons.jsx';
import {
  formatCopCurrency,
  numberToSpanishWords,
  parseCopInput,
} from '../utils/numberToSpanishWords.js';
import { BANK_ACCOUNTS, FISCAL_PERIODS } from '../data/certificatesMock.js';
import './CertificateForm.css';

const CertificateForm = ({
  formData,
  signersConfig,
  onChangeField,
  onSubmitToSignature,
  onSaveDraft,
}) => {
  const valorEnLetras = numberToSpanishWords(formData.valorNumerico);
  const valorFormateado = formatCopCurrency(formData.valorNumerico);

  const handleAmountChange = (e) => {
    const parsed = parseCopInput(e.target.value);
    onChangeField('valorNumerico', parsed);
  };

  return (
    <form
      className="asisco-cert-form-card"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitToSignature();
      }}
    >
      {/* Selector segmentado: Dinero / En especie */}
      <div className="asisco-cert-form__segmented" role="radiogroup" aria-label="Tipo de donación">
        <button
          type="button"
          role="radio"
          aria-checked={formData.tipo === 'Dinero'}
          className={`asisco-cert-form__segment-btn ${
            formData.tipo === 'Dinero' ? 'asisco-cert-form__segment-btn--active' : ''
          }`}
          onClick={() => onChangeField('tipo', 'Dinero')}
        >
          Dinero
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={formData.tipo === 'Especie'}
          className={`asisco-cert-form__segment-btn ${
            formData.tipo === 'Especie' ? 'asisco-cert-form__segment-btn--active' : ''
          }`}
          onClick={() => onChangeField('tipo', 'Especie')}
        >
          En especie
        </button>
      </div>

      {/* Campo adicional de descripción si es En especie */}
      {formData.tipo === 'Especie' && (
        <div className="asisco-cert-form__field">
          <label htmlFor="cert-bienes" className="asisco-cert-form__label">
            Descripción de los bienes donados
          </label>
          <input
            id="cert-bienes"
            type="text"
            className="asisco-cert-form__input"
            value={formData.descripcionBienes || ''}
            onChange={(e) => onChangeField('descripcionBienes', e.target.value)}
            placeholder="Ej: 15 colchones ortopédicos clínicos"
          />
        </div>
      )}

      {/* Valor */}
      <div className="asisco-cert-form__field">
        <label htmlFor="cert-valor" className="asisco-cert-form__label">
          {formData.tipo === 'Especie' ? 'Valor comercial estimado' : 'Valor'}
        </label>
        <input
          id="cert-valor"
          type="text"
          inputMode="numeric"
          className="asisco-cert-form__input"
          value={valorFormateado}
          onChange={handleAmountChange}
        />
      </div>

      {/* Valor en letras */}
      <div className="asisco-cert-form__field">
        <label className="asisco-cert-form__label">Valor en letras</label>
        <div className="asisco-cert-form__readonly-box" aria-live="polite">
          {valorEnLetras}
        </div>
        <span className="asisco-cert-form__helper">Se genera a partir del valor.</span>
      </div>

      {/* Cuenta de consignación */}
      <div className="asisco-cert-form__field">
        <label htmlFor="cert-cuenta" className="asisco-cert-form__label">
          Cuenta de consignación
        </label>
        <div className="asisco-cert-form__select-wrapper">
          <select
            id="cert-cuenta"
            className="asisco-cert-form__select"
            value={formData.cuentaId}
            onChange={(e) => onChangeField('cuentaId', e.target.value)}
          >
            {BANK_ACCOUNTS.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.label}
              </option>
            ))}
          </select>
          <span className="asisco-cert-form__select-icon" aria-hidden="true">
            <ChevronDownIcon size={18} />
          </span>
        </div>
      </div>

      {/* Periodo fiscal */}
      <div className="asisco-cert-form__field">
        <label htmlFor="cert-periodo" className="asisco-cert-form__label">
          Periodo fiscal
        </label>
        <div className="asisco-cert-form__select-wrapper">
          <select
            id="cert-periodo"
            className="asisco-cert-form__select"
            value={formData.periodo}
            onChange={(e) => onChangeField('periodo', e.target.value)}
          >
            {FISCAL_PERIODS.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <span className="asisco-cert-form__select-icon" aria-hidden="true">
            <ChevronDownIcon size={18} />
          </span>
        </div>
      </div>

      {/* Firmantes (Desde Configuración) */}
      <div className="asisco-cert-form__signers-box">
        <span className="asisco-cert-form__signers-title">
          FIRMANTES (DESDE CONFIGURACIÓN)
        </span>
        <p className="asisco-cert-form__signer-line">
          Revisor fiscal: {signersConfig.revisorFiscal.nombre}
        </p>
        <p className="asisco-cert-form__signer-line">
          Representante legal: {signersConfig.representanteLegal.nombre}
        </p>
      </div>

      <p className="asisco-cert-form__consecutivo-note">
        El consecutivo {formData.consecutivoAsignar} se asigna al expedirlo y no se puede
        reutilizar.
      </p>

      {/* Llamados a la acción (CTAs) */}
      <div className="asisco-cert-form__actions">
        <Button type="submit" variant="primary" size="lg" fullWidth>
          Enviar a firma del revisor fiscal
        </Button>
        <div className="asisco-cert-form__draft-action">
          <Button type="button" variant="link" onClick={onSaveDraft}>
            Guardar borrador
          </Button>
        </div>
      </div>
    </form>
  );
};

export default CertificateForm;
