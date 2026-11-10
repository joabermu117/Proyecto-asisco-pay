import React from 'react';
import { Link } from 'react-router-dom';
import Button from '../../../components/ui/Button.jsx';
import { ChevronDownIcon } from '../../../components/ui/Icons.jsx';
import {
  formatCopCurrency,
  numberToSpanishWords,
  parseCopInput,
} from '../utils/numberToSpanishWords.js';
import { BANK_ACCOUNTS, FISCAL_PERIODS } from '../data/certificatesMock.js';
// [SEGURIDAD RBAC]: Importación lista para restringir la acción de firma al Revisor Fiscal
import { useAuth } from '../../auth/context/AuthContext.jsx';
import './CertificateForm.css';

const CertificateForm = ({
  formData,
  signersConfig,
  onChangeField,
  onSubmitToSignature,
  onSaveDraft,
}) => {
  // [SEGURIDAD RBAC]: Descomentar `const canSignCertificate = isRevisorFiscal;` cuando se active la seguridad por roles.
  const { isRevisorFiscal } = useAuth();
  const canSignCertificate = true; /* isRevisorFiscal; */

  const valorEnLetras = numberToSpanishWords(formData.valorNumerico);
  const valorFormateado = formatCopCurrency(formData.valorNumerico);
  const isAlreadySigned = Boolean(
    formData.firmado_por_contador || formData.firmado_revisor_fiscal
  );

  const handleAmountChange = (e) => {
    const parsed = parseCopInput(e.target.value);
    onChangeField('valorNumerico', parsed);
  };

  return (
    <form
      className="asisco-cert-form-card"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSignCertificate) {
          onSubmitToSignature();
        }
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

      {/* Datos del Donante (editables si es nuevo certificado) */}
      <div className="asisco-cert-form__field">
        <label htmlFor="cert-donante" className="asisco-cert-form__label">
          Nombre o Razón Social del Donante
        </label>
        <input
          id="cert-donante"
          type="text"
          className="asisco-cert-form__input"
          value={formData.donante || ''}
          onChange={(e) => onChangeField('donante', e.target.value)}
          placeholder="Nombre completo o empresa"
          required
        />
      </div>

      <div className="asisco-cert-form__field">
        <label htmlFor="cert-documento" className="asisco-cert-form__label">
          Documento ({formData.tipoDocumento || 'CC'})
        </label>
        <input
          id="cert-documento"
          type="text"
          className="asisco-cert-form__input"
          value={formData.documentoCompleto || ''}
          onChange={(e) => onChangeField('documentoCompleto', e.target.value)}
          placeholder="Número de identificación"
          required
        />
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

      {/* Firmantes y Firma Digital (Desde Configuración) */}
      <div className="asisco-cert-form__signers-box">
        <span className="asisco-cert-form__signers-title">
          FIRMANTE AUTORIZADO (DESDE CONFIGURACIÓN)
        </span>
        <p className="asisco-cert-form__signer-line">
          <strong>Revisor Fiscal:</strong> {signersConfig.revisorFiscal.nombre} (T.P.{' '}
          {signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder})
        </p>
        <p className="asisco-cert-form__signer-line">
          <strong>Representante Legal:</strong> {signersConfig.representanteLegal.nombre}
        </p>
        <p className="asisco-cert-form__signer-line" style={{ marginTop: '6px', fontSize: '0.78rem' }}>
          <Link to="/admin/configuracion" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
            Cambiar datos del Revisor Fiscal o subir nueva foto de firma →
          </Link>
        </p>
      </div>

      <p className="asisco-cert-form__consecutivo-note">
        El consecutivo <strong>{formData.consecutivoAsignar}</strong> queda habilitado en el
        portal del donante una vez firmado por el Revisor Fiscal.
      </p>

      {/* Llamados a la acción (CTAs) */}
      <div className="asisco-cert-form__actions">
        {canSignCertificate && (
          <Button type="submit" variant="primary" size="lg" fullWidth>
            {isAlreadySigned
              ? 'Actualizar firma y certificado tributario'
              : 'Firmar y expedir certificado (Revisor Fiscal)'}
          </Button>
        )}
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
