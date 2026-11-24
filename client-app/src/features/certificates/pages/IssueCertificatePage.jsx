import React, { useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import CertificateForm from '../components/CertificateForm.jsx';
import CertificatePreview from '../components/CertificatePreview.jsx';
import { ArrowLeftIcon } from '../../../components/ui/Icons.jsx';
import './IssueCertificatePage.css';

const IssueCertificatePage = ({
  initialCertificate,
  signersConfig,
  onBack,
  onSendToSignature,
}) => {
  const [formData, setFormData] = useState(() => {
    if (!initialCertificate) return null;
    return {
      ...initialCertificate,
      id: initialCertificate.id || null,
      dbId: initialCertificate.dbId || null,
      donacion_id: initialCertificate.donacion_id || null,
      donante_id: initialCertificate.donante_id || null,
      consecutivoAsignar:
        initialCertificate.consecutivoAsignar ||
        initialCertificate.numero ||
        '',
      donante: initialCertificate.donante || '',
      tipoDocumento: initialCertificate.tipoDocumento || 'CC',
      documentoCompleto: initialCertificate.documentoCompleto || '',
      tipo: initialCertificate.tipo || 'Dinero',
      valorNumerico: initialCertificate.valorNumerico ?? 0,
      valorOBienes: initialCertificate.valorOBienes || '',
      descripcionBienes: initialCertificate.descripcionBienes || '',
      cuentaId: initialCertificate.cuentaId || 'davivienda-corriente',
      periodo: initialCertificate.periodo || String(new Date().getFullYear()),
      fechaDonacion: initialCertificate.fechaDonacion || '',
      codigoVerificacion: initialCertificate.codigoVerificacion || '',
      firmado_por_contador: Boolean(
        initialCertificate.firmado_por_contador ||
          initialCertificate.firmado_revisor_fiscal
      ),
      firmado_revisor_fiscal: Boolean(
        initialCertificate.firmado_revisor_fiscal ||
          initialCertificate.firmado_por_contador
      ),
    };
  });

  if (!formData) {
    return (
      <div className="asisco-issue-cert-page">
        <div className="asisco-issue-cert-page__top-nav">
          <button
            type="button"
            className="asisco-issue-cert-page__back-btn"
            onClick={onBack}
          >
            <ArrowLeftIcon size={16} />
            <span>Volver a Certificados</span>
          </button>
        </div>

        <div
          style={{
            background: '#ffffff',
            border: '1px solid var(--border-subtle, #e2e8f0)',
            borderRadius: '14px',
            padding: '40px 28px',
            textAlign: 'center',
            maxWidth: '520px',
            margin: '32px auto',
          }}
        >
          <h1
            className="asisco-issue-cert-page__title"
            style={{ fontSize: '1.3rem', marginBottom: '10px' }}
          >
            No hay un certificado seleccionado
          </h1>
          <p
            className="asisco-issue-cert-page__subtitle"
            style={{ marginBottom: '22px' }}
          >
            Selecciona un certificado desde el listado principal para revisarlo y
            firmarlo digitalmente.
          </p>
          <Button variant="primary" onClick={onBack}>
            Volver a Certificados
          </Button>
        </div>
      </div>
    );
  }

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
        <h1 className="asisco-issue-cert-page__title">
          {formData.firmado_por_contador
            ? 'Certificado Tributario Firmado'
            : 'Revisar y Firmar Certificado Tributario'}
        </h1>
        <p className="asisco-issue-cert-page__subtitle">
          {formData.donante} · Donación del {formData.fechaDonacion} ·{' '}
          {formData.firmado_por_contador
            ? 'Estado: Firmado por Revisor Fiscal'
            : 'Estado: Pendiente de firma del Revisor Fiscal'}
        </p>
      </header>

      <div className="asisco-issue-cert-page__grid">
        <div className="asisco-issue-cert-page__form-col">
          <CertificateForm
            formData={formData}
            signersConfig={signersConfig}
            onChangeField={handleFieldChange}
            onSubmitToSignature={() => onSendToSignature(formData)}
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
