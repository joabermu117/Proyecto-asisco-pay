import React from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './DonationSection.module.css';
import DonationForm from '../DonationForm/DonationForm.jsx';
import DonationBenefits from '../DonationBenefits/DonationBenefits.jsx';
import { useDonationForm } from '../../hooks/useDonationForm.js';

/**
 * Sección principal de donación en la landing.
 * Orquesta el formulario y el sidebar de beneficios,
 * proveyendo el estado del hook useDonationForm al formulario.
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
    handleSelectType,
    handleSelectAmount,
    handleSelectCustom,
    handleCustomAmountChange,
    handleToggleCertificate,
  } = useDonationForm();

  const handleTabSelect = (typeId) => {
    if (typeId === 'inkind') {
      navigate('/donar-en-especie');
      return;
    }
    handleSelectType(typeId);
  };

  const handleDonate = () => {
    const finalAmount = isCustomAmount
      ? parseInt(customAmountValue, 10) || selectedAmount
      : selectedAmount;

    navigate('/donar/datos', {
      state: {
        donationType,
        amount: finalAmount,
        wantsCertificate,
      },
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
          onSelectType={handleTabSelect}
          onSelectAmount={handleSelectAmount}
          onSelectCustom={handleSelectCustom}
          onCustomAmountChange={handleCustomAmountChange}
          onToggleCertificate={handleToggleCertificate}
          onDonate={handleDonate}
        />
        <DonationBenefits />
      </div>
    </section>
  );
};

export default DonationSection;
