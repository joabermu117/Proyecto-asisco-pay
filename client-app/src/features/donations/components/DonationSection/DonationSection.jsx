import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './DonationSection.module.css';
import DonationForm from '../DonationForm/DonationForm.jsx';
import DonationBenefits from '../DonationBenefits/DonationBenefits.jsx';
import { useDonationForm } from '../../hooks/useDonationForm.js';
import { redirectToWompiCheckout } from '../../services/donationApi.js';

/**
 * Sección principal de donación en la landing.
 * Orquesta el formulario y el sidebar de beneficios,
 * redirigiendo directamente al Web Checkout de Wompi al confirmar el monto.
 */
const DonationSection = () => {
  const navigate = useNavigate();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const {
    donationType,
    selectedAmount,
    isCustomAmount,
    customAmountValue,
    wantsCertificate,
    formattedDisplayAmount,
    amountError,
    handleSelectType,
    handleSelectAmount,
    handleSelectCustom,
    handleCustomAmountChange,
    handleCustomAmountBlur,
    handleToggleCertificate,
    validateStep,
  } = useDonationForm();

  const handleTabSelect = (typeId) => {
    if (typeId === 'inkind') {
      navigate('/donar-en-especie');
      return;
    }
    handleSelectType(typeId);
  };

  const handleDonate = async () => {
    const validation = validateStep();
    if (!validation.isValid || isRedirecting) {
      return;
    }

    setIsRedirecting(true);
    try {
      await redirectToWompiCheckout(validation.data);
    } finally {
      setIsRedirecting(false);
    }
  };

  return (
    <section className={styles.section} id="donar-section" aria-label="Sección de donación">
      <div className={styles.container}>
        <DonationForm
          donationType={donationType}
          selectedAmount={selectedAmount}
          isCustomAmount={isCustomAmount}
          customAmountValue={customAmountValue}
          wantsCertificate={wantsCertificate}
          formattedDisplayAmount={formattedDisplayAmount}
          amountError={amountError}
          onSelectType={handleTabSelect}
          onSelectAmount={handleSelectAmount}
          onSelectCustom={handleSelectCustom}
          onCustomAmountChange={handleCustomAmountChange}
          onCustomAmountBlur={handleCustomAmountBlur}
          onToggleCertificate={handleToggleCertificate}
          onDonate={handleDonate}
          isSubmitting={isRedirecting}
        />
        <DonationBenefits />
      </div>
    </section>
  );
};

export default DonationSection;
