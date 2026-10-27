import React, { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import styles from './DatosPage.module.css';
import DonationStepper from '../../../components/DonationStepper/DonationStepper.jsx';
import { DOCUMENT_TYPES } from '../constants/donationOptions.js';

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

  const [donorType, setDonorType] = useState('natural'); // 'natural' | 'empresa'
  const [wantsCert, setWantsCert] = useState(initialData.wantsCertificate !== false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  // Form fields
  const [fullName, setFullName] = useState('Laura Gómez Ríos');
  const [docType, setDocType] = useState('cc');
  const [docNumber, setDocNumber] = useState('1.053.826.441');
  const [email, setEmail] = useState('laura.gomez@correo.com');
  const [phone, setPhone] = useState('310 555 0142');
  const [city, setCity] = useState('Manizales');

  const typeLabel =
    initialData.donationType === 'monthly' ? 'Padrino mensual' : 'Donación única';
  const formattedAmount = Number(initialData.amount || 100000).toLocaleString('es-CO');

  const handleGoBack = () => {
    navigate('/donar');
  };

  const handlePay = (e) => {
    e.preventDefault();
    if (!acceptedTerms) {
      alert('Debes autorizar el tratamiento de datos para continuar.');
      return;
    }

    navigate('/donar/gracias', {
      state: {
        fullName: donorType === 'empresa' ? fullName || 'Empresa Donante' : fullName || 'Laura Gómez',
        amount: initialData.amount || 100000,
        donationType: typeLabel,
        email: email || 'laura.gomez@correo.com',
        docNumber: docNumber || '1.053.826.441',
        wantsCertificate: wantsCert,
      },
    });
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
                setDocType('cc');
              }}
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
            >
              Empresa
            </button>
          </div>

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
                  placeholder={donorType === 'empresa' ? 'Nombre de la empresa' : 'Laura Gómez Ríos'}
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
                  placeholder="1.053.826.441"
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
                  placeholder="laura.gomez@correo.com"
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
                  placeholder="310 555 0142"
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
              >
                Anterior
              </button>
              <button
                type="submit"
                className={styles.btnPrimary}
                id="btn-ir-a-pagar"
              >
                Ir a pagar
              </button>
            </div>

            {/* Nota segura */}
            <p className={styles.lockNote}>
              <LockIcon />
              Al continuar vas a la pasarela de pagos, donde eliges PSE, tarjeta o Nequi.
            </p>
          </form>
        </div>
      </div>
    </main>
  );
};

export default DatosPage;
