import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import styles from './DonarPage.module.css';
import { useDonationForm } from '../hooks/useDonationForm.js';
import DonationForm from '../components/DonationForm/DonationForm.jsx';
import CertificateProcess from '../../../components/CertificateProcess/CertificateProcess.jsx';
import { redirectToWompiCheckout } from '../services/donationApi.js';

/**
 * Página completa de donación (/donar).
 * Reutiliza el componente único <DonationForm /> configurado con 2 columnas y nota de seguridad,
 * redirigiendo directamente al Web Checkout de Wompi al confirmar el monto.
 */
const DonarPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const incomingState = location.state || {};
  const queryTipo = searchParams.get('tipo') || searchParams.get('type');
  const queryFrecuencia = searchParams.get('frecuencia') || searchParams.get('frequency');

  const initialFormState = {
    ...incomingState,
    donationType: queryTipo || incomingState.donationType,
    padrinoFrequency: queryFrecuencia || incomingState.padrinoFrequency,
  };

  const [isRedirecting, setIsRedirecting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const {
    donationType,
    padrinoFrequency,
    selectedAmount,
    isCustomAmount,
    customAmountValue,
    wantsCertificate,
    autoPay,
    formattedDisplayAmount,
    amountError,
    handleSelectType,
    handleSelectFrequency,
    handleSelectAmount,
    handleSelectCustom,
    handleCustomAmountChange,
    handleCustomAmountBlur,
    handleToggleCertificate,
    handleToggleAutoPay,
    validateStep,
  } = useDonationForm(initialFormState);

  const handleTabClick = (typeId) => {
    setCheckoutError('');
    if (typeId === 'inkind') {
      navigate('/donar-en-especie');
      return;
    }
    if (typeId === 'volunteer') {
      navigate('/voluntariado');
      return;
    }
    handleSelectType(typeId);
  };

  const handleContinue = async () => {
    const validation = validateStep();
    if (!validation.isValid || isRedirecting) {
      return;
    }

    setCheckoutError('');
    setIsRedirecting(true);
    try {
      await redirectToWompiCheckout(validation.data);
    } catch {
      setCheckoutError(
        'No pudimos abrir la pasarela de pago en este momento. Por favor intenta nuevamente.'
      );
    } finally {
      setIsRedirecting(false);
    }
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
                <dd className={styles.statLabel}>
                  firmado por el revisor fiscal ·{' '}
                  <Link
                    to="/mis-certificados"
                    style={{
                      color: '#fef3c7',
                      fontWeight: 700,
                      textDecoration: 'underline',
                    }}
                  >
                    Mis certificados
                  </Link>
                </dd>
              </div>
            </dl>
          </div>

          {/* Columna derecha: formulario único reutilizable */}
          <DonationForm
            title="Haz tu donación"
            subtitle={null}
            ctaLabel={`Donar $${formattedDisplayAmount}`}
            columns={2}
            showSecurityNote
            idPrefix="donar-page"
            donationType={donationType}
            padrinoFrequency={padrinoFrequency}
            selectedAmount={selectedAmount}
            isCustomAmount={isCustomAmount}
            customAmountValue={customAmountValue}
            wantsCertificate={wantsCertificate}
            autoPay={autoPay}
            formattedDisplayAmount={formattedDisplayAmount}
            amountError={amountError || checkoutError}
            onSelectType={handleTabClick}
            onSelectFrequency={handleSelectFrequency}
            onSelectAmount={handleSelectAmount}
            onSelectCustom={handleSelectCustom}
            onCustomAmountChange={handleCustomAmountChange}
            onCustomAmountBlur={handleCustomAmountBlur}
            onToggleCertificate={handleToggleCertificate}
            onToggleAutoPay={handleToggleAutoPay}
            onDonate={handleContinue}
            isSubmitting={isRedirecting}
          />
        </div>
      </section>

      {/* Proceso del certificado */}
      <CertificateProcess />
    </main>
  );
};

export default DonarPage;
