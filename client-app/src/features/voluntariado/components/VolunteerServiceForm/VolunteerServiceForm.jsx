import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '../../../../components/ui/FormField.jsx';
import {
  BriefcaseIcon,
  CheckIcon,
  DollarIcon,
  GiftIcon,
  MedicalKitIcon,
  StethoscopeIcon,
  UsersIcon,
  WrenchIcon,
} from '../../../../components/ui/Icons.jsx';
import { DOCUMENT_TYPES } from '../../../donations/constants/donationOptions.js';
import { volunteerServiceSchema } from '../../../donations/schemas/donationSchemas.js';
import { registerVolunteerService } from '../../../donations/services/donationApi.js';
import {
  cleanEmail,
  getDocumentFilter,
  onlyDigits,
  onlyLettersAndSpaces,
} from '../../../../utils/inputFilters.js';
import f from '../../../../styles/contributionForms.module.css';
import { useAuth } from '../../../auth/context/AuthContext.jsx';

const SERVICE_AREAS = [
  {
    id: 'salud',
    title: 'Salud y Terapias',
    desc: 'Fonoaudiología · Psicología · Terapia Ocupacional · Fisioterapia',
    Icon: StethoscopeIcon,
  },
  {
    id: 'talleristas',
    title: 'Talleristas y Capacitación',
    desc: 'Arte · Música · Deporte · Habilidades para la vida · Cocina terapéutica',
    Icon: UsersIcon,
  },
  {
    id: 'profesionales',
    title: 'Servicios Profesionales',
    desc: 'Diseño gráfico · Sistemas / TI · Asesoría legal · Contabilidad · Comunicaciones',
    Icon: MedicalKitIcon,
  },
  {
    id: 'mantenimiento',
    title: 'Mantenimiento de Sede',
    desc: 'Plomería · Electricidad · Pintura · Construcción · Jardinería',
    Icon: WrenchIcon,
  },
];

const AVAILABILITY_OPTIONS = [
  { id: '2 horas semanales', label: '2 horas semanales' },
  { id: '4 horas semanales', label: '4 horas semanales' },
  { id: '6 horas semanales', label: '6 horas semanales' },
  { id: '8+ horas semanales', label: '8+ horas semanales' },
  { id: 'Fines de semana', label: 'Fines de semana' },
  { id: 'Por evento o jornada', label: 'Por evento o jornada' },
];

const WORK_MODALITIES = [
  {
    id: 'presencial',
    title: 'Presencial en Sede',
    desc: 'Calle 58 #23 a 30, Manizales · Sede ASISCO UP',
  },
  {
    id: 'virtual',
    title: 'Virtual',
    desc: 'Videollamada o plataforma acordada',
  },
  {
    id: 'hibrida',
    title: 'Híbrida',
    desc: 'Combinación presencial y virtual',
  },
];

/**
 * Formulario de Ofrecimiento de Servicios Voluntarios (/voluntariado).
 * Construido con el componente genérico <FormField />, React Hook Form + Zod
 * y conectado a POST /api/donors y POST /api/messages en ms-donations.
 */
const VolunteerServiceForm = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [submissionResult, setSubmissionResult] = useState(null);

  const { isAuthenticated, donor, user } = useAuth();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
    formState: { errors, touchedFields, dirtyFields },
  } = useForm({
    resolver: zodResolver(volunteerServiceSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      serviceArea: 'salud',
      profession: '',
      serviceDescription: '',
      availability: '2 horas semanales',
      modality: 'presencial',
      fullName: '',
      docType: 'cc',
      docNumber: '',
      phone: '',
      email: '',
      city: 'Manizales',
      acceptedTerms: false,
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
    }
  }, [isAuthenticated, donor, user, setValue]);

  const selectedArea = watch('serviceArea');
  const selectedModality = watch('modality');
  const docType = watch('docType');
  const acceptedTerms = watch('acceptedTerms');

  const handleDocTypeChange = (e) => {
    const nextDocType = e.target.value;
    const currentDoc = getValues('docNumber');
    if (currentDoc) {
      setValue('docNumber', getDocumentFilter(nextDocType)(currentDoc), {
        shouldValidate: Boolean(touchedFields.docNumber),
      });
    }
  };

  const onSubmit = async (formData) => {
    setServerError('');
    setIsSubmitting(true);

    try {
      const areaObj =
        SERVICE_AREAS.find((a) => a.id === formData.serviceArea) || SERVICE_AREAS[0];
      const modalityObj =
        WORK_MODALITIES.find((m) => m.id === formData.modality) || WORK_MODALITIES[0];

      const donorPayload = {
        tipo_persona: 'NATURAL',
        tipo_documento: (formData.docType || 'cc').toUpperCase(),
        numero_documento: formData.docNumber.trim(),
        nombre_razon_social: formData.fullName.trim(),
        correo: formData.email.trim().toLowerCase(),
        celular: formData.phone.trim(),
        ciudad: formData.city.trim(),
      };

      const result = await registerVolunteerService({
        donor: donorPayload,
        areaLabel: areaObj.title,
        profesion: formData.profession.trim(),
        descripcion: formData.serviceDescription.trim(),
        disponibilidad: formData.availability,
        modalidadLabel: modalityObj.title,
      });

      setSubmissionResult({
        reference: result.reference,
        areaTitle: areaObj.title,
        profession: formData.profession.trim(),
        availability: formData.availability,
        modalityTitle: modalityObj.title,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
      });
    } catch (err) {
      setServerError(
        err?.message ||
          'No pudimos registrar tu postulación en este momento. Verifica tus datos e intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmissionResult(null);
    setServerError('');
    reset();
  };

  const docPlaceholder =
    docType === 'nit'
      ? 'Ej: 900123456-1 (sin puntos)'
      : docType === 'pp' || docType === 'ce'
      ? 'Ej: AB123456'
      : 'Ej: 1053826441 (sin puntos)';

  return (
    <section className={f.formSectionWrapper} aria-label="Formulario de Voluntariado y Servicios">
      <div className={f.formContainer}>
        {/* Barra superior de selección de modalidad */}
        <nav className={f.modeSwitcher} aria-label="Tipo de aporte">
          <Link to="/donar" className={f.modeTab}>
            <DollarIcon size={18} />
            <span>Donación Monetaria</span>
          </Link>
          <Link to="/donar-en-especie" className={f.modeTab}>
            <GiftIcon size={18} />
            <span>Donar Materiales</span>
          </Link>
          <Link
            to="/voluntariado"
            className={`${f.modeTab} ${f.modeTabActiveTeal}`}
            aria-current="page"
          >
            <BriefcaseIcon size={18} />
            <span>Donar Servicios</span>
          </Link>
        </nav>

        {/* Tarjeta principal del formulario */}
        <div className={f.formCard}>
          <header className={f.cardBanner}>
            <h2 className={f.cardBannerTitle}>Ofrecer Servicios Voluntarios</h2>
            <p className={f.cardBannerSubtitle}>
              Completa el formulario y nuestro equipo se pondrá en contacto para coordinar.
            </p>
          </header>

          {submissionResult ? (
            <div className={f.confirmationWrap} role="status" aria-live="polite">
              <div
                className={f.confirmationIconCircle}
                style={{ backgroundColor: '#1f8a7c' }}
                aria-hidden="true"
              >
                <CheckIcon size={32} stroke="white" strokeWidth={3} />
              </div>

              <h3 className={f.confirmationTitle}>
                ¡Gracias por sumar tu talento, {submissionResult.fullName.split(' ')[0]}!
              </h3>
              <p className={f.confirmationSubtitle}>
                Tu ofrecimiento de servicios voluntarios ha sido registrado en el sistema de
                Fundación ASISCO UP. Nuestro equipo coordinador se comunicará contigo pronto.
              </p>

              <div className={f.summaryBox}>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Código de registro</span>
                  <span className={f.summaryValue}>{submissionResult.reference}</span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Área de servicio</span>
                  <span className={f.summaryValue}>{submissionResult.areaTitle}</span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Profesión / Especialidad</span>
                  <span className={f.summaryValue}>{submissionResult.profession}</span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Disponibilidad</span>
                  <span className={f.summaryValue}>{submissionResult.availability}</span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Modalidad</span>
                  <span className={f.summaryValue}>{submissionResult.modalityTitle}</span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Contacto</span>
                  <span className={f.summaryValue}>
                    {submissionResult.phone} · {submissionResult.email}
                  </span>
                </div>
              </div>

              <div className={f.confirmationActions}>
                <button
                  type="button"
                  className={f.secondaryActionBtn}
                  onClick={handleResetForm}
                >
                  Registrar otro servicio
                </button>
                <Link to="/" className={f.secondaryActionBtn}>
                  Volver al inicio
                </Link>
              </div>
            </div>
          ) : (
            <form className={f.formBody} onSubmit={handleSubmit(onSubmit)} noValidate>
              {serverError && (
                <div className={f.serverErrorAlert} role="alert">
                  {serverError}
                </div>
              )}

              {/* PASO 1: Área de servicio */}
              <div className={f.stepBlock}>
                <div className={f.stepHeader}>
                  <span className={`${f.stepBadge} ${f.stepBadgeTeal}`}>1</span>
                  <h3 className={f.stepTitle}>Área de servicio</h3>
                </div>

                <div
                  className={f.cardsGrid2}
                  role="radiogroup"
                  aria-label="Área de servicio voluntario"
                >
                  {SERVICE_AREAS.map(({ id, title, desc, Icon }) => {
                    const isSelected = selectedArea === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`${f.optionCard} ${
                          isSelected ? f.optionCardSelectedTeal : ''
                        }`}
                        onClick={() =>
                          setValue('serviceArea', id, {
                            shouldValidate: true,
                            shouldDirty: true,
                          })
                        }
                      >
                        {isSelected && (
                          <span
                            className={`${f.optionCheckBadge} ${f.optionCheckBadgeTeal}`}
                            aria-hidden="true"
                          >
                            <CheckIcon size={12} stroke="white" strokeWidth={3} />
                          </span>
                        )}
                        <span className={f.optionCardIcon} aria-hidden="true">
                          <Icon size={24} strokeWidth={1.8} />
                        </span>
                        <span className={f.optionCardTitle}>{title}</span>
                        <span className={f.optionCardDesc}>{desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PASO 2: Perfil y detalle del servicio */}
              <div className={f.stepBlock}>
                <div className={f.stepHeader}>
                  <span className={`${f.stepBadge} ${f.stepBadgeTeal}`}>2</span>
                  <h3 className={f.stepTitle}>Detalle del servicio</h3>
                </div>

                <FormField
                  id="volunteer-profession"
                  name="profession"
                  label="Profesión, especialidad u oficio"
                  className={f.mintField}
                  register={register}
                  error={errors.profession}
                  isTouched={touchedFields.profession}
                  isDirty={dirtyFields.profession}
                  placeholder="Ej: Fonoaudiología, Psicología, Diseño gráfico, Docencia artística..."
                  disabled={isSubmitting}
                  required
                />

                <FormField
                  id="volunteer-description"
                  name="serviceDescription"
                  label="¿Cómo te gustaría aportar a la fundación?"
                  as="textarea"
                  rows={3}
                  className={f.mintField}
                  register={register}
                  error={errors.serviceDescription}
                  isTouched={touchedFields.serviceDescription}
                  isDirty={dirtyFields.serviceDescription}
                  placeholder="Ej: Puedo apoyar con sesiones de terapia ocupacional, talleres de música o asesoría contable..."
                  disabled={isSubmitting}
                  required
                />
              </div>

              {/* PASO 3: Disponibilidad y modalidad */}
              <div className={f.stepBlock}>
                <div className={f.stepHeader}>
                  <span className={`${f.stepBadge} ${f.stepBadgeTeal}`}>3</span>
                  <h3 className={f.stepTitle}>Disponibilidad y modalidad</h3>
                </div>

                <FormField
                  id="volunteer-availability"
                  name="availability"
                  label="Disponibilidad de tiempo"
                  as="select"
                  options={AVAILABILITY_OPTIONS}
                  className={f.mintField}
                  register={register}
                  error={errors.availability}
                  isTouched={touchedFields.availability}
                  isDirty={dirtyFields.availability}
                  disabled={isSubmitting}
                />

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span className={f.uploadLabel}>Modalidad de trabajo</span>
                  <div
                    className={f.cardsGrid3}
                    role="radiogroup"
                    aria-label="Modalidad de trabajo"
                  >
                    {WORK_MODALITIES.map((mod) => {
                      const isSelected = selectedModality === mod.id;
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          className={`${f.optionCard} ${
                            isSelected ? f.optionCardSelectedTeal : ''
                          }`}
                          onClick={() =>
                            setValue('modality', mod.id, {
                              shouldValidate: true,
                              shouldDirty: true,
                            })
                          }
                        >
                          {isSelected && (
                            <span
                              className={`${f.optionCheckBadge} ${f.optionCheckBadgeTeal}`}
                              aria-hidden="true"
                            >
                              <CheckIcon size={12} stroke="white" strokeWidth={3} />
                            </span>
                          )}
                          <span className={f.optionCardTitle}>{mod.title}</span>
                          <span className={f.optionCardDesc}>{mod.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* PASO 4: Datos de contacto */}
              <div className={f.stepBlock}>
                <div className={f.stepHeader}>
                  <span className={`${f.stepBadge} ${f.stepBadgeTeal}`}>4</span>
                  <h3 className={f.stepTitle}>Datos de contacto</h3>
                </div>

                <FormField
                  id="volunteer-fullname"
                  name="fullName"
                  label="Nombre completo"
                  className={f.mintField}
                  register={register}
                  error={errors.fullName}
                  isTouched={touchedFields.fullName}
                  isDirty={dirtyFields.fullName}
                  filter={onlyLettersAndSpaces}
                  placeholder="Andrea Gómez Vargas"
                  autoComplete="name"
                  disabled={isSubmitting}
                  required
                />

                <div className={f.fieldRow2}>
                  <FormField
                    id="volunteer-phone"
                    name="phone"
                    label="Teléfono / Celular"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    className={f.mintField}
                    register={register}
                    error={errors.phone}
                    isTouched={touchedFields.phone}
                    isDirty={dirtyFields.phone}
                    filter={onlyDigits}
                    placeholder="310 555 0000"
                    autoComplete="tel-national"
                    disabled={isSubmitting}
                    required
                  />

                  <FormField
                    id="volunteer-email"
                    name="email"
                    label="Correo electrónico"
                    type="email"
                    className={f.mintField}
                    register={register}
                    error={errors.email}
                    isTouched={touchedFields.email}
                    isDirty={dirtyFields.email}
                    filter={cleanEmail}
                    placeholder="andrea@ejemplo.com"
                    autoComplete="email"
                    identifier
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className={f.fieldRow3}>
                  <FormField
                    id="volunteer-doctype"
                    name="docType"
                    label="Tipo de documento"
                    as="select"
                    options={DOCUMENT_TYPES}
                    className={f.mintField}
                    register={register}
                    error={errors.docType}
                    isTouched={touchedFields.docType}
                    isDirty={dirtyFields.docType}
                    onChange={handleDocTypeChange}
                    disabled={isSubmitting}
                  />

                  <FormField
                    id="volunteer-docnumber"
                    name="docNumber"
                    label="Número de documento"
                    className={f.mintField}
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
                    id="volunteer-city"
                    name="city"
                    label="Ciudad"
                    className={f.mintField}
                    register={register}
                    error={errors.city}
                    isTouched={touchedFields.city}
                    isDirty={dirtyFields.city}
                    filter={onlyLettersAndSpaces}
                    placeholder="Manizales"
                    disabled={isSubmitting}
                    required
                  />
                </div>

                {/* Habeas Data */}
                <div
                  className={`${f.habeasBox} ${
                    errors.acceptedTerms ? f.habeasBoxError : ''
                  }`}
                >
                  <label className={f.checkboxLabel} htmlFor="volunteer-habeas">
                    <input
                      id="volunteer-habeas"
                      type="checkbox"
                      className={f.checkboxInput}
                      disabled={isSubmitting}
                      {...register('acceptedTerms')}
                    />
                    <span
                      className={`${f.checkboxVisual} ${
                        acceptedTerms ? f.checkboxVisualCheckedTeal : ''
                      }`}
                      aria-hidden="true"
                    >
                      {acceptedTerms && <CheckIcon size={13} stroke="white" strokeWidth={3} />}
                    </span>
                    <span className={f.checkboxText}>
                      <strong>Acepto Política de Habeas Data:</strong> Autorizo a la Fundación
                      ASISCO UP para recopilar y usar mis datos personales conforme a la Ley 1581
                      de 2012 con fines de contacto y vinculación al programa de voluntariado.
                    </span>
                  </label>

                  {errors.acceptedTerms && (
                    <div className={f.fieldErrorMsg} role="alert">
                      <span className={f.fieldErrorIcon} aria-hidden="true">
                        !
                      </span>
                      <span>{errors.acceptedTerms.message}</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className={`${f.submitBtn} ${f.submitBtnTeal}`}
                  disabled={isSubmitting}
                >
                  <BriefcaseIcon size={20} />
                  <span>
                    {isSubmitting
                      ? 'Enviando postulación...'
                      : 'Ofrecer Servicios Voluntarios'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export default VolunteerServiceForm;
