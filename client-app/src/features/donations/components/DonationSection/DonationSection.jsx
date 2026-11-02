import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './DonationSection.module.css';
import DonationForm from '../DonationForm/DonationForm.jsx';
import DonationBenefits from '../DonationBenefits/DonationBenefits.jsx';
import { useDonationForm } from '../../hooks/useDonationForm.js';

/**
 * Sección principal de donación en la landing.
 * Orquesta el formulario y el sidebar de beneficios,
 * proveyendo el estado y la validación Zod del hook useDonationForm.
 */
const DonationSection = () => {
  const navigate = useNavigate();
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

  const handleDonate = () => {
    const validation = validateStep();
    if (!validation.isValid) {
      return;
    }

    navigate('/donar/datos', {
      state: validation.data,
    });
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
        />
        <DonationBenefits />
      </div>
    </section>
  );
};

export default DonationSection;
