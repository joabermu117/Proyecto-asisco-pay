import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import styles from './DatosPage.module.css';
import DonationStepper from '../../../components/DonationStepper/DonationStepper.jsx';
import FormField from '../../../components/ui/FormField.jsx';
import { CheckIcon, LockIcon } from '../../../components/ui/Icons.jsx';
import { DOCUMENT_TYPES } from '../constants/donationOptions.js';
import { donorStepSchema } from '../schemas/donationSchemas.js';
import {
  onlyDigits,
  onlyLettersAndSpaces,
  cleanCompanyName,
  cleanEmail,
  getDocumentFilter,
} from '../../../utils/inputFilters.js';
import { redirectToWompiCheckout } from '../services/donationApi.js';
import { useAuth } from '../../auth/context/AuthContext.jsx';

/**
 * Página "Tus datos" (/donar/datos) — Paso 2 del flujo de donación.
 * Gestiona validaciones en vivo con React Hook Form + Zod y filtros de teclado
 * para impedir que el usuario ingrese puntos, espacios o formatos inválidos.
 */
const DatosPage = () => {
  const { isAuthenticated, donor, user } = useAuth();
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

  // Autocompletado si el usuario está autenticado
  useEffect(() => {
    if (isAuthenticated && (donor || user)) {
      if (donor?.nombre_razon_social || user?.nombre) {
        setValue('fullName', donor?.nombre_razon_social || user?.nombre || '', {
          shouldValidate: true,
        });
      }
      if (donor?.tipo_documento) {
        setValue('docType', donor.tipo_documento.toLowerCase(), {
          shouldValidate: true,
        });
      }
      if (donor?.numero_documento) {
        setValue('docNumber', donor.numero_documento, {
          shouldValidate: true,
        });
      }
      if (donor?.correo || user?.email) {
        setValue('email', donor?.correo || user?.email || '', {
          shouldValidate: true,
        });
      }
      if (donor?.celular) {
        setValue('phone', donor.celular, {
          shouldValidate: true,
        });
      }
      if (donor?.ciudad) {
        setValue('city', donor.ciudad, {
          shouldValidate: true,
        });
      }
      if (donor?.tipo_persona) {
        setValue(
          'donorType',
          donor.tipo_persona === 'JURIDICA' ? 'empresa' : 'natural',
          { shouldValidate: true }
        );
      }
    }
  }, [isAuthenticated, donor, user, setValue]);

  const donorType = watch('donorType');
  const docType = watch('docType');
  const acceptedTerms = watch('acceptedTerms');

  // Estados de petición al backend
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const isPadrino =
    initialData.donationType === 'padrino' ||
    initialData.donationType === 'monthly' ||
    initialData.donationType === 'RECURRENTE_PADRINO';
  const resolvedPadrinoFrequency =
    initialData.padrinoFrequency === 'annual' ||
    String(initialData.frecuencia || '').toUpperCase() === 'ANUAL'
      ? 'annual'
      : 'monthly';
  const backendFrecuencia = isPadrino
    ? resolvedPadrinoFrequency === 'annual'
      ? 'ANUAL'
      : 'MENSUAL'
    : undefined;

  const typeLabel = isPadrino
    ? resolvedPadrinoFrequency === 'annual'
      ? 'Padrino anual'
      : 'Padrino mensual'
    : 'Donación única';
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
        donationType: isPadrino ? 'padrino' : 'once',
        padrinoFrequency: resolvedPadrinoFrequency,
        frecuencia: backendFrecuencia,
        autoPay: Boolean(initialData.autoPay),
        initiativeId: initialData.initiativeId || null,
        initiativeTitle: initialData.initiativeTitle || null,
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
      const backendTipoPersona = formData.donorType === 'empresa' ? 'JURIDICA' : 'NATURAL';
      const backendTipoDoc = (formData.docType || 'cc').toUpperCase();

      await redirectToWompiCheckout({
        amount: numericAmount,
        donationType: isPadrino ? 'padrino' : 'once',
        padrinoFrequency: resolvedPadrinoFrequency,
        frecuencia: backendFrecuencia,
        autoPay: Boolean(initialData.autoPay),
        wantsCertificate: Boolean(formData.wantsCert),
        donor: {
          tipo_persona: backendTipoPersona,
          tipo_documento: backendTipoDoc,
          numero_documento: formData.docNumber,
          nombre_razon_social: formData.fullName,
          correo: formData.email,
          celular: formData.phone,
          ciudad: formData.city,
        },
      });
    } catch (err) {
      const rawMsg = err?.message || '';
      const isTechnical =
        /failed to fetch|networkerror|load failed|http\s*\d{3}|database|prisma|postgres|econnrefused/i.test(
          rawMsg
        );
      setServerError(
        !rawMsg || isTechnical
          ? 'No pudimos abrir la pasarela de pagos en este momento. Verifica tu conexión e intenta nuevamente.'
          : rawMsg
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
                  {acceptedTerms && <CheckIcon size={14} stroke="white" strokeWidth={3} />}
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
              <LockIcon size={13} />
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
