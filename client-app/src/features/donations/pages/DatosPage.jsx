import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import styles from './DatosPage.module.css';
import DonationStepper from '../../../components/DonationStepper/DonationStepper.jsx';
import { DOCUMENT_TYPES } from '../constants/donationOptions.js';
import { createDonation, buildWompiCheckoutUrl } from '../services/donationApi.js';

/** Ícono de candado */
const LockIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

/** Ícono de check blanco */
const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white"
    strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/**
 * Página "Tus datos" (/donar/datos) — Paso 2 del flujo de donación.
 * Envía los datos del donante y de la donación al backend (POST /api/donations)
 * persistiendo Donor + Donation + DonationCertificate y detectando si es donante recurrente.
 */
const DatosPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Obtener estado pasado desde /donar o fallback
  const initialData = location.state || {
    donationType: 'once',
    amount: 100000,
    wantsCertificate: true,
  };

  const draft = initialData.donorDraft || {};

  const [donorType, setDonorType] = useState(draft.donorType || 'natural'); // 'natural' | 'empresa'
  const [wantsCert, setWantsCert] = useState(initialData.wantsCertificate !== false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  // Form fields (inician limpios o hidratados desde borrador previo)
  const [fullName, setFullName] = useState(draft.fullName || '');
  const [docType, setDocType] = useState(draft.docType || 'cc');
  const [docNumber, setDocNumber] = useState(draft.docNumber || '');
  const [email, setEmail] = useState(draft.email || '');
  const [phone, setPhone] = useState(draft.phone || '');
  const [city, setCity] = useState(draft.city || 'Manizales');

  // Estados de petición al backend
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const typeLabel =
    initialData.donationType === 'monthly' ? 'Padrino mensual' : 'Donación única';
  const numericAmount = Number(initialData.amount || 100000);
  const formattedAmount = numericAmount.toLocaleString('es-CO');

  const handleGoBack = () => {
    navigate('/donar', {
      state: {
        donationType: initialData.donationType,
        amount: numericAmount,
        wantsCertificate: wantsCert,
      },
    });
  };

  const handlePay = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!acceptedTerms) {
      setErrorMessage('Debes autorizar el tratamiento de datos personales (Ley 1581 de 2012) para continuar.');
      return;
    }

    const cleanDocNumber = docNumber.trim().replace(/[\s.]/g, '');
    const cleanPhone = phone.trim().replace(/[\s()-]/g, '');

    if (cleanDocNumber.length < 4) {
      setErrorMessage('Por favor ingresa un número de documento válido (mínimo 4 caracteres).');
      return;
    }

    if (!/^\+?[0-9]{7,15}$/.test(cleanPhone)) {
      setErrorMessage('Por favor ingresa un número de celular válido (entre 7 y 15 dígitos).');
      return;
    }

    setIsSubmitting(true);

    try {
      const backendTipoDonacion =
        initialData.donationType === 'monthly' ? 'RECURRENTE_PADRINO' : 'MONETARIA';
      const backendTipoPersona = donorType === 'empresa' ? 'JURIDICA' : 'NATURAL';
      const backendTipoDoc = (docType || 'cc').toUpperCase();

      const payload = {
        donor: {
          tipo_persona: backendTipoPersona,
          tipo_documento: backendTipoDoc,
          numero_documento: cleanDocNumber,
          nombre_razon_social: fullName.trim(),
          correo: email.trim().toLowerCase(),
          celular: cleanPhone,
          ciudad: city.trim(),
        },
        tipo: backendTipoDonacion,
        monto: numericAmount,
        requiere_certificado: Boolean(wantsCert),
        habeas_data: true,
        medio_pago: 'WOMPI',
        ...(backendTipoDonacion === 'RECURRENTE_PADRINO'
          ? { cuota_mensual: numericAmount, dia_cobro: new Date().getDate() }
          : {}),
      };

      const result = await createDonation(payload);
      const reference = result?.donation?.referencia || '';

      // Si ya están activas las credenciales de producción/sandbox de Wompi, redirigir al Web Checkout real
      if (import.meta.env.VITE_WOMPI_LIVE === 'true' && result?.checkout) {
        const redirectUrl = `${window.location.origin}/donar/gracias?ref=${encodeURIComponent(reference)}`;
        window.location.href = buildWompiCheckoutUrl(
          { ...result.checkout, redirectUrl },
          payload.donor
        );
        return;
      }

      navigate(`/donar/gracias${reference ? `?ref=${encodeURIComponent(reference)}` : ''}`, {
        state: {
          donationResult: result,
          fullName: result?.donor?.nombre_razon_social || fullName.trim(),
          amount: Number(result?.donation?.monto ?? numericAmount),
          donationType: typeLabel,
          email: result?.donor?.correo || email.trim(),
          docType: result?.donor?.tipo_documento || backendTipoDoc,
          docNumber: result?.donor?.numero_documento || cleanDocNumber,
          phone: result?.donor?.celular || cleanPhone,
          city: result?.donor?.ciudad || city.trim(),
          wantsCertificate: Boolean(result?.donation?.requiere_certificado ?? wantsCert),
          transactionStatus: result?.donation?.estado_transaccion || 'PENDIENTE',
          receiptNumber: result?.certificate?.numero_consecutivo || null,
          taxCertificateNumber: result?.taxCertificate?.numero_consecutivo || null,
          reference,
          checkout: result?.checkout || null,
          issueDate: result?.donation?.createdAt || new Date().toISOString(),
          paymentMethod: result?.donation?.medio_pago || 'WOMPI',
          isReturningDonor: Boolean(result?.isReturningDonor),
          previousDonationsCount: Number(result?.previousDonationsCount || 0),
        },
      });
    } catch (err) {
      setErrorMessage(
        err?.message || 'No pudimos procesar tu donación en este momento. Verifica tus datos e intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.card}>
          {/* Stepper: Paso 2 activo */}
          <DonationStepper currentStep={2} />

          {/* Header */}
          <div className={styles.headerRow}>
            <h1 className={styles.title}>Tus datos</h1>
            <button
              type="button"
              onClick={handleGoBack}
              className={styles.changeAmountLink}
              disabled={isSubmitting}
            >
              Cambiar monto
            </button>
          </div>

          <p className={styles.subtitle}>
            {typeLabel} · ${formattedAmount}
          </p>

          {/* Selector de persona natural / empresa */}
          <div className={styles.tabs} role="tablist" aria-label="Tipo de persona">
            <button
              type="button"
              role="tab"
              aria-selected={donorType === 'natural'}
              className={`${styles.tab} ${donorType === 'natural' ? styles.tabActive : ''}`}
              onClick={() => {
                setDonorType('natural');
                if (docType === 'nit') setDocType('cc');
              }}
              disabled={isSubmitting}
            >
              Persona natural
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={donorType === 'empresa'}
              className={`${styles.tab} ${donorType === 'empresa' ? styles.tabActive : ''}`}
              onClick={() => {
                setDonorType('empresa');
                setDocType('nit');
              }}
              disabled={isSubmitting}
            >
              Empresa
            </button>
          </div>

          {errorMessage && (
            <div className={styles.errorAlert} role="alert">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handlePay}>
            {/* Grid de campos */}
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="input-fullname">
                  {donorType === 'empresa' ? 'Razón social' : 'Nombres y apellidos'}
                </label>
                <input
                  id="input-fullname"
                  type="text"
                  className={styles.input}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={donorType === 'empresa' ? 'Ej: Fundación Aliada S.A.S.' : 'Ej: Laura Gómez Ríos'}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="select-doctype">
                  Tipo de documento
                </label>
                <select
                  id="select-doctype"
                  className={styles.select}
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  disabled={isSubmitting}
                >
                  {DOCUMENT_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="input-docnumber">
                  Número de documento
                </label>
                <input
                  id="input-docnumber"
                  type="text"
                  className={styles.input}
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  placeholder={donorType === 'empresa' ? 'Ej: 900123456-1' : 'Ej: 1053826441'}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="input-email">
                  Correo electrónico
                </label>
                <input
                  id="input-email"
                  type="email"
                  className={styles.input}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ejemplo@correo.com"
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="input-phone">
                  Celular
                </label>
                <input
                  id="input-phone"
                  type="tel"
                  className={styles.input}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej: 3105550142"
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="input-city">
                  Ciudad
                </label>
                <input
                  id="input-city"
                  type="text"
                  className={styles.input}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Manizales"
                  disabled={isSubmitting}
                  required
                />
              </div>
            </div>

            {/* Tarjeta de certificado con toggle switch */}
            <div className={styles.certCard}>
              <div className={styles.certHeader}>
                <span className={styles.certTitle}>Quiero certificado de donación</span>
                <label className={styles.switch} aria-label="Activar certificado de donación">
                  <input
                    type="checkbox"
                    checked={wantsCert}
                    onChange={(e) => setWantsCert(e.target.checked)}
                    disabled={isSubmitting}
                  />
                  <span className={styles.slider} />
                </label>
              </div>
              <p className={styles.certDesc}>
                Se expide a nombre de la persona o empresa de arriba, con su número de
                documento. Si dona una empresa, elige "Empresa" y escribe la razón social y el NIT.
              </p>
            </div>

            {/* Checkbox autorización de datos */}
            <label className={styles.termsLabel} htmlFor="terms-checkbox">
              <span
                className={`${styles.termsBox} ${acceptedTerms ? styles.termsBoxChecked : ''}`}
                aria-hidden="true"
              >
                {acceptedTerms && <CheckIcon />}
              </span>
              <input
                id="terms-checkbox"
                type="checkbox"
                className={styles.termsInput}
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                disabled={isSubmitting}
              />
              <span className={styles.termsText}>
                Autorizo el tratamiento de mis datos para gestionar la donación y expedir el
                certificado (Ley 1581 de 2012).
              </span>
            </label>

            {/* Botones de acción */}
            <div className={styles.btnRow}>
              <button
                type="button"
                onClick={handleGoBack}
                className={styles.btnSecondary}
                disabled={isSubmitting}
              >
                Anterior
              </button>
              <button
                type="submit"
                className={styles.btnPrimary}
                id="btn-ir-a-pagar"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Procesando donación...' : 'Confirmar donación'}
              </button>
            </div>

            {/* Nota segura */}
            <p className={styles.lockNote}>
              <LockIcon />
              Tus datos quedan registrados de forma segura y recibirás tu comprobante de pago al instante.
            </p>
          </form>
        </div>
      </div>
    </main>
  );
};

export default DatosPage;
