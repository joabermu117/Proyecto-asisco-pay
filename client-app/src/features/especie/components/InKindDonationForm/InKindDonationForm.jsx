import React, { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '../../../../components/ui/FormField.jsx';
import {
  BoxIcon,
  BriefcaseIcon,
  CameraIcon,
  CheckIcon,
  DollarIcon,
  FoodHygieneIcon,
  GiftIcon,
  PuzzleIcon,
  ShirtIcon,
  StethoscopeIcon,
} from '../../../../components/ui/Icons.jsx';
import { DOCUMENT_TYPES } from '../../../donations/constants/donationOptions.js';
import { inKindDonationSchema } from '../../../donations/schemas/donationSchemas.js';
import { registerInKindDonation } from '../../../donations/services/donationApi.js';
import {
  cleanCompanyName,
  cleanEmail,
  getDocumentFilter,
  onlyDigits,
  onlyLettersAndSpaces,
} from '../../../../utils/inputFilters.js';
import f from '../../../../styles/contributionForms.module.css';
import { useAuth } from '../../../auth/context/AuthContext.jsx';

const MATERIAL_CATEGORIES = [
  {
    id: 'juguetes',
    title: 'Juguetes Didácticos',
    desc: 'Bloques, rompecabezas, juegos de estimulación sensorial',
    Icon: PuzzleIcon,
  },
  {
    id: 'ropa',
    title: 'Ropa y Calzado',
    desc: 'Para niños y adultos',
    Icon: ShirtIcon,
  },
  {
    id: 'terapeutico',
    title: 'Material Terapéutico',
    desc: 'Implementos para terapia ocupacional y física',
    Icon: StethoscopeIcon,
  },
  {
    id: 'alimentos',
    title: 'Alimentos y Aseo',
    desc: 'Alimentos no perecederos, productos de higiene',
    Icon: FoodHygieneIcon,
  },
  {
    id: 'otros',
    title: 'Otros',
    desc: 'Mobiliario, libros, materiales escolares y más',
    Icon: BoxIcon,
  },
];

const ITEM_CONDITION_OPTIONS = [
  { id: 'Nuevo', label: 'Nuevo' },
  { id: 'Usado - Como nuevo', label: 'Usado - Como nuevo' },
  { id: 'Usado - Buen estado', label: 'Usado - Buen estado' },
];

const DELIVERY_MODALITY_OPTIONS = [
  {
    id: 'sede',
    title: 'Entrega en Sede',
    desc: 'Calle 58 #23 a 30, Manizales, Caldas · Sede Fundación ASISCO UP',
    backendStatus: 'PENDIENTE_RECEPCION',
  },
  {
    id: 'recogida',
    title: 'Coordinar Recogida',
    desc: 'Programar recogida a domicilio en Manizales para donaciones voluminosas',
    backendStatus: 'PENDIENTE_ENTREGA',
  },
];

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Formulario de Registro de Donación de Materiales / En Especie.
 * Construido con el componente genérico <FormField />, React Hook Form + Zod
 * y conectado al endpoint POST /api/donations (tipo: EN_ESPECIE) de ms-donations.
 */
const InKindDonationForm = () => {
  const fileInputRef = useRef(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [pickupAddressError, setPickupAddressError] = useState('');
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
    resolver: zodResolver(inKindDonationSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      category: 'juguetes',
      description: '',
      itemCondition: 'Nuevo',
      estimatedQuantity: '',
      deliveryMethod: 'sede',
      donorType: 'natural',
      fullName: '',
      docType: 'cc',
      docNumber: '',
      phone: '',
      email: '',
      city: 'Manizales',
      wantsCert: true,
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
      if (donor?.tipo_persona) {
        setValue(
          'donorType',
          donor.tipo_persona === 'JURIDICA' ? 'empresa' : 'natural',
          { shouldValidate: true }
        );
      }
    }
  }, [isAuthenticated, donor, user, setValue]);

  const selectedCategory = watch('category');
  const deliveryMethod = watch('deliveryMethod');
  const donorType = watch('donorType');
  const docType = watch('docType');
  const wantsCert = watch('wantsCert');
  const acceptedTerms = watch('acceptedTerms');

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
      setValue('docNumber', getDocumentFilter(nextDocType)(currentDoc), {
        shouldValidate: Boolean(touchedFields.docNumber),
      });
    }
  };

  const handlePhotoChange = (e) => {
    setPhotoError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setPhotoError('Formato no permitido. Selecciona una imagen JPG, PNG o WEBP.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError('La imagen supera el tamaño máximo permitido de 5MB.');
      e.target.value = '';
      return;
    }

    setPhotoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPhotoPreviewUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreviewUrl('');
    setPhotoError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const onSubmit = async (formData) => {
    setServerError('');
    setPickupAddressError('');

    if (formData.deliveryMethod === 'recogida') {
      const cleanedAddress = pickupAddress.trim();
      if (cleanedAddress.length < 6) {
        setPickupAddressError(
          'Ingresa una dirección válida en Manizales para coordinar la recogida.'
        );
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const categoryObj =
        MATERIAL_CATEGORIES.find((c) => c.id === formData.category) ||
        MATERIAL_CATEGORIES[0];
      const modalityObj =
        DELIVERY_MODALITY_OPTIONS.find((m) => m.id === formData.deliveryMethod) ||
        DELIVERY_MODALITY_OPTIONS[0];

      const fullSpecDescription = [
        `[${categoryObj.title}] ${formData.description.trim()}`,
        `Estado: ${formData.itemCondition}`,
        `Cantidad estimada: ${formData.estimatedQuantity.trim()}`,
        `Modalidad: ${modalityObj.title}`,
        formData.deliveryMethod === 'recogida' && pickupAddress.trim()
          ? `Dirección de recogida: ${pickupAddress.trim()}`
          : 'Entrega en sede: Calle 58 #23 a 30, Manizales, Caldas',
        photoFile ? `Referencia de foto (coordinar por WhatsApp): ${photoFile.name}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      const donorPayload = {
        tipo_persona: formData.donorType === 'empresa' ? 'JURIDICA' : 'NATURAL',
        tipo_documento: (formData.docType || 'cc').toUpperCase(),
        numero_documento: formData.docNumber.trim(),
        nombre_razon_social: formData.fullName.trim(),
        correo: formData.email.trim().toLowerCase(),
        celular: formData.phone.trim(),
        ciudad: formData.city.trim(),
      };

      const result = await registerInKindDonation({
        donor: donorPayload,
        descripcion_especie: fullSpecDescription,
        estado_entrega: modalityObj.backendStatus,
        requiere_certificado: Boolean(formData.wantsCert),
        habeas_data: true,
        categoriaLabel: categoryObj.title,
      });

      setSubmissionResult({
        reference: result?.donation?.referencia || `ESP-${Date.now().toString().slice(-6)}`,
        categoryTitle: categoryObj.title,
        description: formData.description.trim(),
        itemCondition: formData.itemCondition,
        estimatedQuantity: formData.estimatedQuantity.trim(),
        deliveryLabel:
          formData.deliveryMethod === 'recogida'
            ? `${modalityObj.title} — ${pickupAddress.trim()}`
            : `${modalityObj.title} (Calle 58 #23 a 30, Manizales, Caldas)`,
        donorName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        wantsCert: Boolean(formData.wantsCert),
        confirmationMessage:
          result?.confirmation?.message ||
          'Donación en especie registrada exitosamente. El equipo de logística de Fundación ASISCO UP coordinará la recepción de los elementos.',
      });
    } catch (err) {
      setServerError(
        err?.message ||
          'No pudimos registrar la donación en este momento. Verifica tus datos e intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmissionResult(null);
    setServerError('');
    setPickupAddress('');
    setPickupAddressError('');
    handleRemovePhoto();
    reset();
  };

  const docPlaceholder =
    docType === 'nit'
      ? 'Ej: 900123456-1 (sin puntos)'
      : docType === 'pp' || docType === 'ce'
      ? 'Ej: AB123456'
      : 'Ej: 1053826441 (sin puntos)';

  return (
    <section className={f.formSectionWrapper} aria-label="Formulario de Donación de Materiales">
      <div className={f.formContainer}>
        {/* Barra superior de selección de modalidad */}
        <nav className={f.modeSwitcher} aria-label="Tipo de aporte">
          <Link to="/donar" className={f.modeTab}>
            <DollarIcon size={18} />
            <span>Donación Monetaria</span>
          </Link>
          <Link
            to="/donar-en-especie"
            className={`${f.modeTab} ${f.modeTabActiveAmber}`}
            aria-current="page"
          >
            <GiftIcon size={18} />
            <span>Donar Materiales</span>
          </Link>
          <Link to="/voluntariado" className={f.modeTab}>
            <BriefcaseIcon size={18} />
            <span>Donar Servicios</span>
          </Link>
        </nav>

        {/* Tarjeta principal del formulario */}
        <div className={f.formCard}>
          <header className={f.cardBanner}>
            <h2 className={f.cardBannerTitle}>Registrar Donación de Materiales</h2>
            <p className={f.cardBannerSubtitle}>
              Completa el formulario para registrar tu donación. Te contactaremos para coordinar
              la entrega.
            </p>
          </header>

          {submissionResult ? (
            <div className={f.confirmationWrap} role="status" aria-live="polite">
              <div
                className={f.confirmationIconCircle}
                style={{ backgroundColor: '#f39200' }}
                aria-hidden="true"
              >
                <CheckIcon size={32} stroke="white" strokeWidth={3} />
              </div>

              <h3 className={f.confirmationTitle}>
                ¡Donación de materiales registrada!
              </h3>
              <p className={f.confirmationSubtitle}>
                {submissionResult.confirmationMessage}
              </p>

              <div className={f.summaryBox}>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Referencia de seguimiento</span>
                  <span className={f.summaryValue}>{submissionResult.reference}</span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Categoría</span>
                  <span className={f.summaryValue}>{submissionResult.categoryTitle}</span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Elemento y estado</span>
                  <span className={f.summaryValue}>
                    {submissionResult.itemCondition} · {submissionResult.estimatedQuantity}
                  </span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Modalidad de entrega</span>
                  <span className={f.summaryValue}>{submissionResult.deliveryLabel}</span>
                </div>
                <div className={f.summaryRow}>
                  <span className={f.summaryLabel}>Donante</span>
                  <span className={f.summaryValue}>{submissionResult.donorName}</span>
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
                  Registrar otra donación
                </button>
                <Link to="/mis-certificados" className={f.secondaryActionBtn}>
                  Consultar mis certificados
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

              {/* PASO 1: ¿Qué deseas donar? */}
              <div className={f.stepBlock}>
                <div className={f.stepHeader}>
                  <span className={`${f.stepBadge} ${f.stepBadgeAmber}`}>1</span>
                  <h3 className={f.stepTitle}>¿Qué deseas donar?</h3>
                </div>

                <div
                  className={f.cardsGrid3}
                  role="radiogroup"
                  aria-label="Categoría de materiales a donar"
                >
                  {MATERIAL_CATEGORIES.map(({ id, title, desc, Icon }) => {
                    const isSelected = selectedCategory === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`${f.optionCard} ${
                          isSelected ? f.optionCardSelectedAmber : ''
                        }`}
                        onClick={() =>
                          setValue('category', id, { shouldValidate: true, shouldDirty: true })
                        }
                      >
                        {isSelected && (
                          <span
                            className={`${f.optionCheckBadge} ${f.optionCheckBadgeAmber}`}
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

              {/* PASO 2: Detalle del elemento */}
              <div className={f.stepBlock}>
                <div className={f.stepHeader}>
                  <span className={`${f.stepBadge} ${f.stepBadgeAmber}`}>2</span>
                  <h3 className={f.stepTitle}>Detalle del elemento</h3>
                </div>

                <FormField
                  id="inkind-description"
                  name="description"
                  label="Descripción del producto o elemento"
                  as="textarea"
                  rows={3}
                  className={f.mintField}
                  register={register}
                  error={errors.description}
                  isTouched={touchedFields.description}
                  isDirty={dirtyFields.description}
                  placeholder="Ej: Juego de bloques lógicos de madera, incluye 48 piezas de colores y formas variadas..."
                  disabled={isSubmitting}
                  required
                />

                <div className={f.fieldRow2}>
                  <FormField
                    id="inkind-condition"
                    name="itemCondition"
                    label="Estado del ítem"
                    as="select"
                    options={ITEM_CONDITION_OPTIONS}
                    className={f.mintField}
                    register={register}
                    error={errors.itemCondition}
                    isTouched={touchedFields.itemCondition}
                    isDirty={dirtyFields.itemCondition}
                    disabled={isSubmitting}
                  />

                  <FormField
                    id="inkind-quantity"
                    name="estimatedQuantity"
                    label="Cantidad estimada"
                    className={f.mintField}
                    register={register}
                    error={errors.estimatedQuantity}
                    isTouched={touchedFields.estimatedQuantity}
                    isDirty={dirtyFields.estimatedQuantity}
                    placeholder="Ej: 3 unidades, 1 bolsa..."
                    disabled={isSubmitting}
                    required
                  />
                </div>

                {/* Referencia de imagen del producto (opcional) */}
                <div className={f.uploadBlock}>
                  <span className={f.uploadLabel}>
                    Referencia fotográfica del producto{' '}
                    <span className={f.uploadOptionalTag}>(opcional)</span>
                  </span>

                  <input
                    ref={fileInputRef}
                    id="inkind-photo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className={f.uploadHiddenInput}
                    onChange={handlePhotoChange}
                    disabled={isSubmitting}
                  />

                  {!photoFile ? (
                    <label htmlFor="inkind-photo-upload" className={f.uploadDropzone}>
                      <span className={f.uploadIcon} aria-hidden="true">
                        <CameraIcon size={28} strokeWidth={1.7} />
                      </span>
                      <span className={f.uploadTitle}>Seleccionar foto de referencia</span>
                      <span className={f.uploadHint}>
                        Registraremos el nombre del archivo para coordinar el envío de la foto por
                        WhatsApp si el equipo la necesita.
                      </span>
                    </label>
                  ) : (
                    <div className={f.uploadPreviewCard}>
                      <div className={f.uploadPreviewInfo}>
                        {photoPreviewUrl && (
                          <img
                            src={photoPreviewUrl}
                            alt="Vista previa del artículo"
                            className={f.uploadThumb}
                          />
                        )}
                        <div>
                          <p className={f.uploadFileName}>{photoFile.name}</p>
                          <p className={f.uploadFileSize}>
                            {(photoFile.size / 1024).toFixed(1)} KB · Se registrará como referencia
                            para coordinar por WhatsApp
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className={f.uploadRemoveBtn}
                      >
                        Quitar foto
                      </button>
                    </div>
                  )}

                  {photoError && (
                    <div className={f.fieldErrorMsg} role="alert">
                      <span className={f.fieldErrorIcon} aria-hidden="true">
                        !
                      </span>
                      <span>{photoError}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* PASO 3: Modalidad de entrega */}
              <div className={f.stepBlock}>
                <div className={f.stepHeader}>
                  <span className={`${f.stepBadge} ${f.stepBadgeAmber}`}>3</span>
                  <h3 className={f.stepTitle}>Modalidad de entrega</h3>
                </div>

                <div
                  className={f.cardsGrid2}
                  role="radiogroup"
                  aria-label="Modalidad de entrega"
                >
                  {DELIVERY_MODALITY_OPTIONS.map((mod) => {
                    const isSelected = deliveryMethod === mod.id;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`${f.optionCard} ${
                          isSelected ? f.optionCardSelectedAmber : ''
                        }`}
                        onClick={() => {
                          setValue('deliveryMethod', mod.id, {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                          if (mod.id !== 'recogida') {
                            setPickupAddressError('');
                          }
                        }}
                      >
                        {isSelected && (
                          <span
                            className={`${f.optionCheckBadge} ${f.optionCheckBadgeAmber}`}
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

                {deliveryMethod === 'sede' ? (
                  <div
                    style={{
                      marginTop: '14px',
                      padding: '14px 16px',
                      borderRadius: '12px',
                      backgroundColor: '#e8f4f2',
                      border: '1px solid #b7dfd7',
                      color: '#17544b',
                      fontSize: '0.9rem',
                      lineHeight: 1.5,
                    }}
                  >
                    <strong>Dirección de nuestra sede:</strong> Calle 58 #23 a 30, Manizales,
                    Caldas. Una vez registres tu donación, nuestro equipo coordinará contigo el
                    horario de recepción.
                  </div>
                ) : (
                  <div style={{ marginTop: '14px' }}>
                    <label
                      htmlFor="inkind-pickup-address"
                      style={{
                        display: 'block',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                        color: '#1f2937',
                        marginBottom: '6px',
                      }}
                    >
                      Dirección de recogida en Manizales <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      id="inkind-pickup-address"
                      type="text"
                      value={pickupAddress}
                      onChange={(e) => {
                        setPickupAddress(e.target.value);
                        if (pickupAddressError && e.target.value.trim().length >= 6) {
                          setPickupAddressError('');
                        }
                      }}
                      onBlur={() => {
                        if (pickupAddress.trim().length < 6) {
                          setPickupAddressError(
                            'Ingresa una dirección válida en Manizales para coordinar la recogida.'
                          );
                        }
                      }}
                      placeholder="Ej: Carrera 23 #62-45, Barrio Palermo, Manizales"
                      disabled={isSubmitting}
                      aria-invalid={pickupAddressError ? 'true' : 'false'}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: '10px',
                        border: pickupAddressError ? '1.5px solid #dc2626' : '1.5px solid #cbd5e1',
                        backgroundColor: '#f8fafc',
                        fontSize: '0.94rem',
                        boxSizing: 'border-box',
                      }}
                      required
                    />
                    {pickupAddressError && (
                      <div className={f.fieldErrorMsg} role="alert" style={{ marginTop: '6px' }}>
                        <span className={f.fieldErrorIcon} aria-hidden="true">
                          !
                        </span>
                        <span>{pickupAddressError}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* PASO 4: Datos de contacto */}
              <div className={f.stepBlock}>
                <div className={f.stepHeader}>
                  <span className={`${f.stepBadge} ${f.stepBadgeAmber}`}>4</span>
                  <h3 className={f.stepTitle}>Datos de contacto</h3>
                </div>

                <div className={f.personaTabs} role="tablist" aria-label="Tipo de donante">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={donorType === 'natural'}
                    className={`${f.personaTab} ${
                      donorType === 'natural' ? f.personaTabActive : ''
                    }`}
                    onClick={() => handleSelectDonorType('natural')}
                    disabled={isSubmitting}
                  >
                    Persona natural
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={donorType === 'empresa'}
                    className={`${f.personaTab} ${
                      donorType === 'empresa' ? f.personaTabActive : ''
                    }`}
                    onClick={() => handleSelectDonorType('empresa')}
                    disabled={isSubmitting}
                  >
                    Empresa
                  </button>
                </div>

                <FormField
                  id="inkind-fullname"
                  name="fullName"
                  label={donorType === 'empresa' ? 'Razón social' : 'Nombre completo'}
                  className={f.mintField}
                  register={register}
                  error={errors.fullName}
                  isTouched={touchedFields.fullName}
                  isDirty={dirtyFields.fullName}
                  filter={donorType === 'empresa' ? cleanCompanyName : onlyLettersAndSpaces}
                  placeholder={
                    donorType === 'empresa'
                      ? 'Ej: Comercializadora Andina S.A.S.'
                      : 'Andrea Gómez Vargas'
                  }
                  disabled={isSubmitting}
                  required
                />

                <div className={f.fieldRow2}>
                  <FormField
                    id="inkind-phone"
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
                    disabled={isSubmitting}
                    required
                  />

                  <FormField
                    id="inkind-email"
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
                    identifier
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className={f.fieldRow3}>
                  <FormField
                    id="inkind-doctype"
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
                    id="inkind-docnumber"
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
                    id="inkind-city"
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

                {/* Solicitud de certificado tributario */}
                <div className={f.habeasBox}>
                  <label className={f.checkboxLabel} htmlFor="inkind-wants-cert">
                    <input
                      id="inkind-wants-cert"
                      type="checkbox"
                      className={f.checkboxInput}
                      disabled={isSubmitting}
                      {...register('wantsCert')}
                    />
                    <span
                      className={`${f.checkboxVisual} ${
                        wantsCert ? f.checkboxVisualCheckedAmber : ''
                      }`}
                      aria-hidden="true"
                    >
                      {wantsCert && <CheckIcon size={13} stroke="white" strokeWidth={3} />}
                    </span>
                    <span className={f.checkboxText}>
                      <strong>Solicitar certificado de donación en especie:</strong> Expedido y
                      firmado por el revisor fiscal una vez se verifique la entrega física en sede.
                    </span>
                  </label>
                </div>

                {/* Habeas Data */}
                <div
                  className={`${f.habeasBox} ${
                    errors.acceptedTerms ? f.habeasBoxError : ''
                  }`}
                >
                  <label className={f.checkboxLabel} htmlFor="inkind-habeas">
                    <input
                      id="inkind-habeas"
                      type="checkbox"
                      className={f.checkboxInput}
                      disabled={isSubmitting}
                      {...register('acceptedTerms')}
                    />
                    <span
                      className={`${f.checkboxVisual} ${
                        acceptedTerms ? f.checkboxVisualCheckedAmber : ''
                      }`}
                      aria-hidden="true"
                    >
                      {acceptedTerms && <CheckIcon size={13} stroke="white" strokeWidth={3} />}
                    </span>
                    <span className={f.checkboxText}>
                      <strong>Acepto Política de Habeas Data:</strong> Autorizo a la Fundación
                      ASISCO UP para recopilar y usar mis datos personales conforme a la Ley 1581
                      de 2012 con el fin de coordinar la recepción y certificación de esta donación.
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
                  className={`${f.submitBtn} ${f.submitBtnAmber}`}
                  disabled={isSubmitting}
                >
                  <GiftIcon size={20} />
                  <span>
                    {isSubmitting
                      ? 'Registrando donación...'
                      : 'Registrar Donación de Materiales'}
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

export default InKindDonationForm;
