import React from 'react';
import styles from './DonationSection.module.css';
import DonationForm from '../DonationForm/DonationForm.jsx';
import DonationBenefits from '../DonationBenefits/DonationBenefits.jsx';
import { useDonationForm } from '../../hooks/useDonationForm.js';

/**
 * Sección principal de donación.
 * Orquesta el formulario y el sidebar de beneficios,
 * proveyendo el estado del hook useDonationForm al formulario.
 */
const DonationSection = () => {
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

  const handleDonate = () => {
    // TODO: integrar con pasarela de pago
    console.info('Iniciando donación:', {
      donationType,
      amount: isCustomAmount ? customAmountValue : selectedAmount,
      wantsCertificate,
    });
  };

  return (
    <section className={styles.section} aria-label="Sección de donación">
      <div className={styles.container}>
        <DonationForm
          donationType={donationType}
          selectedAmount={selectedAmount}
          isCustomAmount={isCustomAmount}
          customAmountValue={customAmountValue}
          wantsCertificate={wantsCertificate}
          formattedDisplayAmount={formattedDisplayAmount}
          onSelectType={handleSelectType}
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
