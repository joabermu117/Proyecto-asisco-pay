import { useState } from 'react';
import { DONATION_TYPES, DEFAULT_AMOUNT } from '../constants/donationOptions.js';

/**
 * Hook que encapsula toda la lógica de estado del formulario de donaciones.
 * Desacopla el comportamiento del componente visual DonationForm.
 */
export const useDonationForm = () => {
  const [donationType, setDonationType] = useState(DONATION_TYPES[0].id);
  const [selectedAmount, setSelectedAmount] = useState(DEFAULT_AMOUNT);
  const [isCustomAmount, setIsCustomAmount] = useState(false);
  const [customAmountValue, setCustomAmountValue] = useState('');
  const [wantsCertificate, setWantsCertificate] = useState(true);

  const handleSelectType = (typeId) => {
    setDonationType(typeId);
  };

  const handleSelectAmount = (amount) => {
    setIsCustomAmount(false);
    setSelectedAmount(amount);
    setCustomAmountValue('');
  };

  const handleSelectCustom = () => {
    setIsCustomAmount(true);
    setSelectedAmount(null);
  };

  const handleCustomAmountChange = (value) => {
    // Solo acepta números positivos
    const numeric = value.replace(/\D/g, '');
    setCustomAmountValue(numeric);
  };

  const handleToggleCertificate = () => {
    setWantsCertificate((prev) => !prev);
  };

  /** Retorna el monto a mostrar en el botón CTA */
  const getDisplayAmount = () => {
    if (isCustomAmount) {
      return customAmountValue ? parseInt(customAmountValue, 10) : 0;
    }
    return selectedAmount ?? 0;
  };

  /** Formatea el monto en pesos colombianos (e.g. 100000 → "100.000") */
  const formatAmount = (amount) => {
    if (!amount && amount !== 0) return '0';
    return amount.toLocaleString('es-CO');
  };

  const displayAmount = getDisplayAmount();

  return {
    // Estado
    donationType,
    selectedAmount,
    isCustomAmount,
    customAmountValue,
    wantsCertificate,
    displayAmount,
    formattedDisplayAmount: formatAmount(displayAmount),

    // Handlers
    handleSelectType,
    handleSelectAmount,
    handleSelectCustom,
    handleCustomAmountChange,
    handleToggleCertificate,
  };
};
