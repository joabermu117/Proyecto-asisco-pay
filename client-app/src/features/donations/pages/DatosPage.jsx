import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import styles from './DatosPage.module.css';
import DonationStepper from '../../../components/DonationStepper/DonationStepper.jsx';
import FormField from '../../../components/ui/FormField.jsx';
import { DOCUMENT_TYPES } from '../constants/donationOptions.js';
import { donorStepSchema } from '../schemas/donationSchemas.js';
import {
  onlyDigits,
  onlyLettersAndSpaces,
  cleanCompanyName,
  cleanEmail,
  getDocumentFilter,
} from '../../../utils/inputFilters.js';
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
 * Gestiona validaciones en vivo con React Hook Form + Zod y filtros de teclado
 * para impedir que el usuario ingrese puntos, espacios o formatos inválidos.
 */
const DatosPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Obtener estado pasado desde /donar o fallback seguro
  const initialData = location.state || {
    donationType: 'once',
    amount: 100000,
    wantsCertificate: true,
  };

  const draft = initialData.donorDraft || {};

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors, touchedFields, dirtyFields },
  } = useForm({
    resolver: zodResolver(donorStepSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      donorType: draft.donorType || 'natural',
      fullName: draft.fullName || '',
      docType: draft.docType || 'cc',
      docNumber: draft.docNumber || '',
      email: draft.email || '',
      phone: draft.phone || '',
      city: draft.city || 'Manizales',
      wantsCert:
        draft.wantsCert !== undefined
          ? Boolean(draft.wantsCert)
          : initialData.wantsCertificate !== false,
      acceptedTerms: Boolean(draft.acceptedTerms),
    },
  });

  const donorType = watch('donorType');
  const docType = watch('docType');
  const wantsCert = watch('wantsCert');
  const acceptedTerms = watch('acceptedTerms');

  // Estados de petición al backend
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const typeLabel =
    initialData.donationType === 'monthly' ? 'Padrino mensual' : 'Donación única';
  const numericAmount = Number(initialData.amount || 100000);
  const formattedAmount = numericAmount.toLocaleString('es-CO');

  const handleSelectDonorType = (nextType) => {
    setValue('donorType', nextType, { shouldValidate: Boolean(touchedFields.fullName) });

    if (nextType === 'empresa') {
      setValue('docType', 'nit', { shouldValidate: true });
      const currentDoc = getValues('docNumber');
      if (currentDoc) {
        setValue('docNumber', getDocumentFilter('nit')(currentDoc), {
          shouldValidate: Boolean(touchedFields.docNumber),
        });
      }
    } else if (docType === 'nit') {
      setValue('docType', 'cc', { shouldValidate: true });
      const currentDoc = getValues('docNumber');
      if (currentDoc) {
        setValue('docNumber', getDocumentFilter('cc')(currentDoc), {
          shouldValidate: Boolean(touchedFields.docNumber),
        });
      }
    }
  };

  const handleDocTypeChange = (e) => {
    const nextDocType = e.target.value;
    const currentDoc = getValues('docNumber');
    if (currentDoc) {
      const cleaned = getDocumentFilter(nextDocType)(currentDoc);
      setValue('docNumber', cleaned, {
        shouldValidate: Boolean(touchedFields.docNumber),
      });
    }
  };

  const handleGoBack = () => {
    const currentValues = getValues();
    navigate('/donar', {
      state: {
        donationType: initialData.donationType,
        amount: numericAmount,
        wantsCertificate: currentValues.wantsCert,
        donorDraft: currentValues,
      },
    });
  };

  const onSubmit = async (formData) => {
    setServerError('');
    setIsSubmitting(true);

    try {
      const backendTipoDonacion =
        initialData.donationType === 'monthly' ? 'RECURRENTE_PADRINO' : 'MONETARIA';
      const backendTipoPersona = formData.donorType === 'empresa' ? 'JURIDICA' : 'NATURAL';
      const backendTipoDoc = (formData.docType || 'cc').toUpperCase();

      const payload = {
        donor: {
          tipo_persona: backendTipoPersona,
          tipo_documento: backendTipoDoc,
          numero_documento: formData.docNumber,
          nombre_razon_social: formData.fullName,
          correo: formData.email,
          celular: formData.phone,
          ciudad: formData.city,
        },
        tipo: backendTipoDonacion,
        monto: numericAmount,
        requiere_certificado: Boolean(formData.wantsCert),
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
          fullName: result?.donor?.nombre_razon_social || formData.fullName,
          amount: Number(result?.donation?.monto ?? numericAmount),
          donationType: typeLabel,
          email: result?.donor?.correo || formData.email,
          docType: result?.donor?.tipo_documento || backendTipoDoc,
          docNumber: result?.donor?.numero_documento || formData.docNumber,
          phone: result?.donor?.celular || formData.phone,
          city: result?.donor?.ciudad || formData.city,
          wantsCertificate: Boolean(result?.donation?.requiere_certificado ?? formData.wantsCert),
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
      setServerError(
        err?.message || 'No pudimos procesar tu donación en este momento. Verifica tus datos e intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const docPlaceholder =
    docType === 'nit'
      ? 'Ej: 900123456-1 (sin puntos)'
      : docType === 'pp' || docType === 'ce'
      ? 'Ej: AB123456'
      : 'Ej: 1053826441 (sin puntos)';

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
              onClick={() => handleSelectDonorType('natural')}
              disabled={isSubmitting}
            >
              Persona natural
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={donorType === 'empresa'}
              className={`${styles.tab} ${donorType === 'empresa' ? styles.tabActive : ''}`}
              onClick={() => handleSelectDonorType('empresa')}
              disabled={isSubmitting}
            >
              Empresa
            </button>
          </div>

          {serverError && (
            <div className={styles.errorAlert} role="alert">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            {/* Grid de campos con validación reactiva en vivo */}
            <div className={styles.formGrid}>
              <FormField
                id="input-fullname"
                name="fullName"
                label={donorType === 'empresa' ? 'Razón social' : 'Nombres y apellidos'}
                register={register}
                error={errors.fullName}
                isTouched={touchedFields.fullName}
                isDirty={dirtyFields.fullName}
                filter={donorType === 'empresa' ? cleanCompanyName : onlyLettersAndSpaces}
                placeholder={
                  donorType === 'empresa'
                    ? 'Ej: Fundación Aliada S.A.S.'
                    : 'Ej: Laura Gómez Ríos'
                }
                autoComplete={donorType === 'empresa' ? 'organization' : 'name'}
                disabled={isSubmitting}
                required
              />

              <FormField
                id="select-doctype"
                name="docType"
                label="Tipo de documento"
                as="select"
                options={DOCUMENT_TYPES}
                register={register}
                error={errors.docType}
                isTouched={touchedFields.docType}
                isDirty={dirtyFields.docType}
                onChange={handleDocTypeChange}
                disabled={isSubmitting}
              />

              <FormField
                id="input-docnumber"
                name="docNumber"
                label="Número de documento"
                register={register}
                error={errors.docNumber}
                isTouched={touchedFields.docNumber}
                isDirty={dirtyFields.docNumber}
                filter={getDocumentFilter(docType)}
                placeholder={docPlaceholder}
                inputMode={docType === 'cc' || docType === 'nit' ? 'numeric' : 'text'}
                identifier
                disabled={isSubmitting}
                required
              />

              <FormField
                id="input-email"
                name="email"
                label="Correo electrónico"
                type="email"
                register={register}
                error={errors.email}
                isTouched={touchedFields.email}
                isDirty={dirtyFields.email}
                filter={cleanEmail}
                placeholder="ejemplo@correo.com"
                autoComplete="email"
                identifier
                disabled={isSubmitting}
                required
              />

              <FormField
                id="input-phone"
                name="phone"
                label="Celular"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                register={register}
                error={errors.phone}
                isTouched={touchedFields.phone}
                isDirty={dirtyFields.phone}
                filter={onlyDigits}
                placeholder="Ej: 3105550142 (10 dígitos)"
                autoComplete="tel-national"
                disabled={isSubmitting}
                required
              />

              <FormField
                id="input-city"
                name="city"
                label="Ciudad"
                register={register}
                error={errors.city}
                isTouched={touchedFields.city}
                isDirty={dirtyFields.city}
                filter={onlyLettersAndSpaces}
                placeholder="Manizales"
                autoComplete="address-level2"
                disabled={isSubmitting}
                required
              />
            </div>

            {/* Tarjeta de certificado con toggle switch */}
            <div className={styles.certCard}>
              <div className={styles.certHeader}>
                <span className={styles.certTitle}>Quiero certificado de donación</span>
                <label className={styles.switch} aria-label="Activar certificado de donación">
                  <input
                    type="checkbox"
                    disabled={isSubmitting}
                    {...register('wantsCert')}
                  />
                  <span className={styles.slider} />
                </label>
              </div>
              <p className={styles.certDesc}>
                Se expide a nombre de la persona o empresa de arriba, con su número de
                documento. Si dona una empresa, elige "Empresa" y escribe la razón social y el NIT.
              </p>
            </div>

            {/* Checkbox autorización de datos (Ley 1581 de 2012) */}
            <div className={styles.termsBlock}>
              <label className={styles.termsLabel} htmlFor="terms-checkbox">
                <input
                  id="terms-checkbox"
                  type="checkbox"
                  className={styles.termsInput}
                  disabled={isSubmitting}
                  aria-invalid={errors.acceptedTerms ? 'true' : 'false'}
                  aria-describedby={errors.acceptedTerms ? 'terms-error' : undefined}
                  {...register('acceptedTerms')}
                />
                <span
                  className={`${styles.termsBox} ${acceptedTerms ? styles.termsBoxChecked : ''} ${
                    errors.acceptedTerms ? styles.termsBoxError : ''
                  }`}
                  aria-hidden="true"
                >
                  {acceptedTerms && <CheckIcon />}
                </span>
                <span className={styles.termsText}>
                  Autorizo el tratamiento de mis datos para gestionar la donación y expedir el
                  certificado (Ley 1581 de 2012).
                </span>
              </label>

              {errors.acceptedTerms && (
                <div id="terms-error" className={styles.termsError} role="alert" aria-live="polite">
                  <span className={styles.termsErrorIcon} aria-hidden="true">!</span>
                  <span>{errors.acceptedTerms.message}</span>
                </div>
              )}
            </div>

            {/* Botones de acción */}
            <div className={styles.btnRow}>
              <button
                type="button"
                onClick={handleGoBack}
                className={styles.btnSecondary}
                disabled={isSubmitting}
              >
                Volver
              </button>
              <button
                type="submit"
                className={styles.btnPrimary}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Procesando...' : `Pagar $${formattedAmount}`}
              </button>
            </div>

            {/* Nota de seguridad */}
            <p className={styles.lockNote}>
              <LockIcon />
              Serás redirigido a la pasarela de pagos (PSE, tarjeta o Nequi). ASISCO no guarda los
              datos de tu tarjeta.
            </p>
          </form>
        </div>
      </div>
    </main>
  );
};

export default DatosPage;
