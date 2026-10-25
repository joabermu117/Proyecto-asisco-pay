import React, { useState } from 'react';
import CertificateForm from '../components/CertificateForm.jsx';
import CertificatePreview from '../components/CertificatePreview.jsx';
import { ArrowLeftIcon } from '../../../components/ui/Icons.jsx';
import './IssueCertificatePage.css';

const IssueCertificatePage = ({
  initialCertificate,
  signersConfig,
  onBack,
  onSendToSignature,
  onSaveDraft,
}) => {
  const [formData, setFormData] = useState(() => ({
    id: initialCertificate?.id || 'cert-3',
    consecutivoAsignar: initialCertificate?.consecutivoAsignar || '013-2026',
    donante: initialCertificate?.donante || 'Jorge Iván Salcedo',
    tipoDocumento: initialCertificate?.tipoDocumento || 'CC',
    documentoCompleto: initialCertificate?.documentoCompleto || '75.084.221',
    tipo: initialCertificate?.tipo || 'Dinero',
    valorNumerico: initialCertificate?.valorNumerico ?? 1200000,
    valorOBienes: initialCertificate?.valorOBienes || '$1.200.000',
    descripcionBienes: initialCertificate?.descripcionBienes || '',
    cuentaId: initialCertificate?.cuentaId || 'davivienda-corriente',
    periodo: initialCertificate?.periodo || '2025',
    fechaDonacion: initialCertificate?.fechaDonacion || '14 de marzo de 2025',
    codigoVerificacion:
      initialCertificate?.codigoVerificacion || 'ASC-013-2026-7F3K',
  }));

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  return (
    <div className="asisco-issue-cert-page">
      <div className="asisco-issue-cert-page__top-nav">
        <button
          type="button"
          className="asisco-issue-cert-page__back-btn"
          onClick={onBack}
        >
          <ArrowLeftIcon size={16} />
          <span>Volver a certificados</span>
        </button>
      </div>

      <header className="asisco-issue-cert-page__header">
        <h1 className="asisco-issue-cert-page__title">Emitir certificado</h1>
        <p className="asisco-issue-cert-page__subtitle">
          {formData.donante} · Donación del {formData.fechaDonacion}
        </p>
      </header>

      <div className="asisco-issue-cert-page__grid">
        <div className="asisco-issue-cert-page__form-col">
          <CertificateForm
            formData={formData}
            signersConfig={signersConfig}
            onChangeField={handleFieldChange}
            onSubmitToSignature={() => onSendToSignature(formData)}
            onSaveDraft={() => onSaveDraft(formData)}
          />
        </div>

        <div className="asisco-issue-cert-page__preview-col">
          <CertificatePreview
            formData={formData}
            signersConfig={signersConfig}
          />
        </div>
      </div>
    </div>
  );
};

export default IssueCertificatePage;
