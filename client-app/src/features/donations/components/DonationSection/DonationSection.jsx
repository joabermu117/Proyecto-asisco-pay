import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './DonationSection.module.css';
import DonationForm from '../DonationForm/DonationForm.jsx';
import DonationBenefits from '../DonationBenefits/DonationBenefits.jsx';
import { useDonationForm } from '../../hooks/useDonationForm.js';
import { redirectToWompiCheckout } from '../../services/donationApi.js';

/**
 * Sección principal de donación en la landing (/).
 * Presenta las 4 opciones (Una vez, Padrino, En especie y Voluntariado),
 * redirigiendo a cada flujo correspondiente o abriendo el Widget de Wompi.
 */
const DonationSection = () => {
  const navigate = useNavigate();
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
  } = useDonationForm();

  const handleTabSelect = (typeId) => {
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

  const handleDonate = async () => {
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
    <section className={styles.section} id="donar-section" aria-label="Sección de donación">
      <div className={styles.container}>
        <DonationForm
          donationType={donationType}
          padrinoFrequency={padrinoFrequency}
          selectedAmount={selectedAmount}
          isCustomAmount={isCustomAmount}
          customAmountValue={customAmountValue}
          wantsCertificate={wantsCertificate}
          autoPay={autoPay}
          formattedDisplayAmount={formattedDisplayAmount}
          amountError={amountError || checkoutError}
          onSelectType={handleTabSelect}
          onSelectFrequency={handleSelectFrequency}
          onSelectAmount={handleSelectAmount}
          onSelectCustom={handleSelectCustom}
          onCustomAmountChange={handleCustomAmountChange}
          onCustomAmountBlur={handleCustomAmountBlur}
          onToggleCertificate={handleToggleCertificate}
          onToggleAutoPay={handleToggleAutoPay}
          onDonate={handleDonate}
          isSubmitting={isRedirecting}
        />
        <DonationBenefits />
      </div>
    </section>
  );
};

export default DonationSection;
