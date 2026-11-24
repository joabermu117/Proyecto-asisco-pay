import { useState, useEffect } from 'react';
import { DONATION_TYPES, DONATION_AMOUNTS, DEFAULT_AMOUNT } from '../constants/donationOptions.js';
import { amountStepSchema, MIN_DONATION_AMOUNT } from '../schemas/donationSchemas.js';
import { onlyDigits } from '../../../utils/inputFilters.js';

/**
 * Normaliza el identificador del tipo de donación para mantener retrocompatibilidad
 * con enlaces que envían 'monthly' convirtiéndolos a 'padrino'.
 */
const normalizeDonationType = (rawType) => {
  if (!rawType) return DONATION_TYPES[0].id;
  const cleaned = String(rawType).toLowerCase();
  if (
    cleaned === 'monthly' ||
    cleaned === 'padrino' ||
    cleaned === 'plan-padrino' ||
    cleaned === 'recurrente_padrino'
  ) {
    return 'padrino';
  }
  return rawType;
};

/**
 * Hook que encapsula el estado y la validación Zod del Paso 1 (selección de monto y modalidad).
 *
 * @param {object} [initialState] - Estado opcional para restaurar cuando el usuario navega a /donar
 */
export const useDonationForm = (initialState = {}) => {
  const initialAmount = initialState.amount ?? DEFAULT_AMOUNT;
  const isPresetAmount = DONATION_AMOUNTS.includes(Number(initialAmount));

  const [donationType, setDonationType] = useState(
    normalizeDonationType(initialState.donationType)
  );
  const [padrinoFrequency, setPadrinoFrequency] = useState(
    initialState.padrinoFrequency === 'annual' || initialState.frecuencia === 'ANUAL'
      ? 'annual'
      : 'monthly'
  );

  // Sincronizar cuando el usuario navega con parámetros URL o location.state hacia Plan Padrino
  useEffect(() => {
    if (initialState.donationType) {
      setDonationType(normalizeDonationType(initialState.donationType));
    }
    if (initialState.padrinoFrequency || initialState.frecuencia) {
      setPadrinoFrequency(
        initialState.padrinoFrequency === 'annual' || initialState.frecuencia === 'ANUAL'
          ? 'annual'
          : 'monthly'
      );
    }
  }, [initialState.donationType, initialState.padrinoFrequency, initialState.frecuencia]);

  const [selectedAmount, setSelectedAmount] = useState(
    isPresetAmount ? Number(initialAmount) : null
  );
  const [isCustomAmount, setIsCustomAmount] = useState(!isPresetAmount);
  const [customAmountValue, setCustomAmountValue] = useState(
    !isPresetAmount && initialAmount ? onlyDigits(String(initialAmount)) : ''
  );
  const [wantsCertificate, setWantsCertificate] = useState(
    initialState.wantsCertificate !== undefined ? Boolean(initialState.wantsCertificate) : true
  );
  const [autoPay, setAutoPay] = useState(Boolean(initialState.autoPay));
  const [amountError, setAmountError] = useState('');

  const handleSelectType = (typeId) => {
    setDonationType(normalizeDonationType(typeId));
  };

  const handleSelectFrequency = (freqId) => {
    setPadrinoFrequency(freqId === 'annual' ? 'annual' : 'monthly');
  };

  const handleSelectAmount = (amount) => {
    setIsCustomAmount(false);
    setSelectedAmount(amount);
    setCustomAmountValue('');
    setAmountError('');
  };

  const handleSelectCustom = () => {
    setIsCustomAmount(true);
    setSelectedAmount(null);
    setAmountError('');
  };

  const handleCustomAmountChange = (value) => {
    // Filtro en vivo: solo permite dígitos enteros positivos
    const numeric = onlyDigits(value);
    setCustomAmountValue(numeric);

    if (amountError) {
      const parsed = numeric ? parseInt(numeric, 10) : 0;
      if (parsed >= MIN_DONATION_AMOUNT) {
        setAmountError('');
      }
    }
  };

  const handleCustomAmountBlur = () => {
    if (!isCustomAmount) return;
    const parsed = customAmountValue ? parseInt(customAmountValue, 10) : 0;
    const result = amountStepSchema.shape.amount.safeParse(parsed);
    if (!result.success) {
      setAmountError(result.error.issues[0]?.message || 'Ingresa un monto válido.');
    } else {
      setAmountError('');
    }
  };

  const handleToggleCertificate = () => {
    setWantsCertificate((prev) => !prev);
  };

  const handleToggleAutoPay = () => {
    setAutoPay((prev) => !prev);
  };

  /** Retorna el monto numérico actual */
  const getDisplayAmount = () => {
    if (isCustomAmount) {
      return customAmountValue ? parseInt(customAmountValue, 10) : 0;
    }
    return selectedAmount ?? 0;
  };

  /**
   * Valida el formulario de monto con Zod antes de abrir la pasarela Wompi.
   * @returns {{ isValid: boolean, data?: { donationType: string, padrinoFrequency: string, amount: number, wantsCertificate: boolean } }}
   */
  const validateStep = () => {
    const currentAmount = getDisplayAmount();
    const result = amountStepSchema.safeParse({
      donationType,
      padrinoFrequency,
      amount: currentAmount,
      wantsCertificate,
      autoPay: donationType === 'padrino' || donationType === 'monthly' ? autoPay : false,
    });

    if (!result.success) {
      const amountIssue = result.error.issues.find((i) => i.path.includes('amount'));
      setAmountError(
        amountIssue?.message ||
          `Por favor ingresa un monto mínimo de $${MIN_DONATION_AMOUNT.toLocaleString('es-CO')} COP.`
      );
      return { isValid: false };
    }

    setAmountError('');
    return {
      isValid: true,
      data: result.data,
    };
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
    padrinoFrequency,
    selectedAmount,
    isCustomAmount,
    customAmountValue,
    wantsCertificate,
    autoPay,
    displayAmount,
    formattedDisplayAmount: formatAmount(displayAmount),
    amountError,

    // Handlers
    handleSelectType,
    handleSelectFrequency,
    handleSelectAmount,
    handleSelectCustom,
    handleCustomAmountChange,
    handleCustomAmountBlur,
    handleToggleCertificate,
    handleToggleAutoPay,
    validateStep,
  };
};
