import React, { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '../../../components/ui/Button.jsx';
import FormField from '../../../components/ui/FormField.jsx';
import { adminRegisterDonationSchema } from '../schemas/donationSchemas.js';
import {
  cleanCompanyName,
  cleanEmail,
  onlyNit,
  onlyDigits,
  onlyLettersAndSpaces,
} from '../../../utils/inputFilters.js';
import './DonorActionModals.css';

const ADMIN_DONATION_MODALITIES = [
  { id: 'MONETARIA', label: 'Donación Monetaria Única' },
  { id: 'RECURRENTE_PADRINO', label: 'Plan Padrino (Mensual Recurrente)' },
  { id: 'EN_ESPECIE', label: 'Donación en Especie (Bienes / Insumos)' },
];

const PERSONA_TYPES = [
  { id: 'NATURAL', label: 'Persona Natural' },
  { id: 'JURIDICA', label: 'Persona Jurídica (Empresa)' },
];

const DOC_TYPES = [
  { id: 'CC', label: 'Cédula de Ciudadanía (CC)' },
  { id: 'NIT', label: 'NIT Empresarial' },
  { id: 'CE', label: 'Cédula de Extranjería (CE)' },
  { id: 'PP', label: 'Pasaporte (PP)' },
];

const PAYMENT_METHODS = [
  { id: 'TRANSFERENCIA', label: 'Transferencia Bancaria' },
  { id: 'WOMPI', label: 'Pasarela Wompi (PSE / Nequi / Tarjeta)' },
  { id: 'CONSIGNACION', label: 'Consignación Directa' },
  { id: 'EFECTIVO_SEDE', label: 'Entrega en Sede' },
];

/**
 * Componente base de diálogo modal nativo (<dialog>) con soporte declarativo closedby="any"
 * y fallback para navegadores sin closedBy nativo.
 */
export const NativeModalDialog = ({
  titleId,
  wide = false,
  onClose,
  children,
}) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (!dialog.open) {
      dialog.showModal();
    }

    const handleCloseEvent = () => {
      dialog.returnValue = '';
      onClose?.();
    };

    dialog.addEventListener('close', handleCloseEvent);

    // Fallback para navegadores sin soporte de HTMLDialogElement.prototype.closedBy
    let cleanupFallback = null;
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      const onPointerDown = (e) => {
        if (e.target === dialog) {
          pressedOutside = isOutside(e);
        } else {
          pressedOutside = false;
        }
      };
      const onPointerUp = (e) => {
        if (e.target === dialog && pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleCloseEvent);
      if (cleanupFallback) cleanupFallback();
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      className={`asisco-modal ${wide ? 'asisco-modal--wide' : ''}`}
      aria-labelledby={titleId}
      {...{ closedby: 'any' }}
    >
      {children}
    </dialog>
  );
};

export const ContactDonorModal = ({ donor, onClose, onSend }) => {
  const titleId = useId();
  const donorName = donor?.nombre_razon_social || donor?.nombre || 'Donante';
  const donorEmail = donor?.correo || '';

  const [channel, setChannel] = useState('EMAIL');
  const [subject, setSubject] = useState(
    donor?.estado === 'pendiente' || donor?.estado === 'PAUSADA'
      ? 'Acompañamiento de tu Plan Padrino en ASISCO'
      : '¡Gracias por tu valioso aporte a los programas de ASISCO!'
  );
  const [message, setMessage] = useState(
    donor?.estado === 'pendiente' || donor?.estado === 'PAUSADA'
      ? `Hola ${donorName}, te escribimos desde la Asociación de Interés Social Comunitario ASISCO para acompañarte en la gestión de tu aporte mensual.`
      : `Hola ${donorName}, en nombre de todos los jóvenes y familias de ASISCO te agradecemos de corazón tu apoyo a nuestros programas en Manizales.`
  );
  const [isSending, setIsSending] = useState(false);

  if (!donor) return null;

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setIsSending(true);
    try {
      await onSend({
        donor,
        donante_id: donor.donante_id || donor.id,
        donacion_id: donor.donacion_id || null,
        tipo_canal: channel,
        asunto: subject,
        cuerpo: message,
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <NativeModalDialog titleId={titleId} onClose={onClose}>
      <header className="asisco-modal__header">
        <div>
          <h3 id={titleId} className="asisco-modal__title">
            Enviar comunicación al donante
          </h3>
          <p className="asisco-modal__subtitle">
            Para: <strong>{donorName}</strong> {donorEmail ? `(${donorEmail})` : ''}
          </p>
        </div>
        <button
          type="button"
          className="asisco-modal__close"
          onClick={onClose}
          aria-label="Cerrar ventana de mensaje"
        >
          ✕
        </button>
      </header>

      <form className="asisco-modal__form" onSubmit={handleFormSubmit}>
        <div className="asisco-modal__field">
          <label className="asisco-modal__label" htmlFor="contact-channel">
            Canal de comunicación
          </label>
          <select
            id="contact-channel"
            className="asisco-modal__select"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
          >
            <option value="EMAIL">Correo electrónico (EMAIL)</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS">Mensaje de texto (SMS)</option>
          </select>
        </div>

        <div className="asisco-modal__field">
          <label className="asisco-modal__label" htmlFor="contact-subject">
            Asunto
          </label>
          <input
            id="contact-subject"
            type="text"
            className="asisco-modal__input"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            autoFocus
            required
          />
        </div>

        <div className="asisco-modal__field">
          <label className="asisco-modal__label" htmlFor="contact-message">
            Mensaje
          </label>
          <textarea
            id="contact-message"
            rows={4}
            className="asisco-modal__textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
        </div>

        <footer className="asisco-modal__footer">
          <Button variant="outline" onClick={onClose} disabled={isSending}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={isSending}>
            {isSending ? 'Registrando...' : 'Registrar y enviar'}
          </Button>
        </footer>
      </form>
    </NativeModalDialog>
  );
};

export const RegisterDonationModal = ({ onClose, onRegister }) => {
  const titleId = useId();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, touchedFields, dirtyFields },
  } = useForm({
    resolver: zodResolver(adminRegisterDonationSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      tipoPersona: 'NATURAL',
      tipoDocumento: 'CC',
      nombre: '',
      correo: '',
      documento: '',
      celular: '3100000000',
      ciudad: 'Manizales',
      tipo: 'MONETARIA',
      monto: '100000',
      descripcionEspecie: '',
      medioPago: 'TRANSFERENCIA',
      requiereCertificado: true,
    },
  });

  const selectedTipo = watch('tipo');
  const selectedPersona = watch('tipoPersona');

  const handlePersonaChange = (e) => {
    const val = e.target.value;
    if (val === 'JURIDICA') {
      setValue('tipoDocumento', 'NIT', { shouldValidate: true });
    } else {
      setValue('tipoDocumento', 'CC', { shouldValidate: true });
    }
  };

  const onSubmit = async (formData) => {
    setIsSubmitting(true);
    try {
      const isInKind = formData.tipo === 'EN_ESPECIE';
      const numericAmount = isInKind ? null : Number(formData.monto);

      const apiPayload = {
        donor: {
          tipo_persona: formData.tipoPersona,
          tipo_documento: formData.tipoDocumento,
          numero_documento: formData.documento.trim(),
          nombre_razon_social: formData.nombre.trim(),
          correo: formData.correo.trim().toLowerCase(),
          celular: formData.celular.trim(),
          ciudad: formData.ciudad.trim(),
        },
        tipo: formData.tipo,
        requiere_certificado: Boolean(formData.requiereCertificado),
        habeas_data: true,
        ...(isInKind
          ? {
              descripcion_especie: formData.descripcionEspecie.trim(),
              estado_entrega: 'PENDIENTE_RECEPCION',
            }
          : {
              monto: numericAmount,
              medio_pago: formData.medioPago || 'TRANSFERENCIA',
              ...(formData.tipo === 'RECURRENTE_PADRINO'
                ? {
                    cuota_mensual: numericAmount,
                    dia_cobro: new Date().getDate(),
                  }
                : {}),
            }),
      };

      await onRegister(apiPayload);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <NativeModalDialog titleId={titleId} wide onClose={onClose}>
      <header className="asisco-modal__header">
        <div>
          <h3 id={titleId} className="asisco-modal__title">
            Registrar nueva donación en base de datos
          </h3>
          <p className="asisco-modal__subtitle">
            Registra aportes monetarios, suscripciones de Plan Padrino o donaciones en especie.
          </p>
        </div>
        <button
          type="button"
          className="asisco-modal__close"
          onClick={onClose}
          aria-label="Cerrar registro de donación"
        >
          ✕
        </button>
      </header>

      <form className="asisco-modal__form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="asisco-modal__row">
          <FormField
            id="admin-reg-tipo-donacion"
            name="tipo"
            label="Modalidad de donación"
            as="select"
            options={ADMIN_DONATION_MODALITIES}
            register={register}
            error={errors.tipo}
            isTouched={touchedFields.tipo}
            isDirty={dirtyFields.tipo}
          />

          <FormField
            id="admin-reg-tipo-persona"
            name="tipoPersona"
            label="Tipo de aportante"
            as="select"
            options={PERSONA_TYPES}
            register={register}
            error={errors.tipoPersona}
            isTouched={touchedFields.tipoPersona}
            isDirty={dirtyFields.tipoPersona}
            onChange={handlePersonaChange}
          />
        </div>

        <FormField
          id="admin-reg-nombre"
          name="nombre"
          label={selectedPersona === 'JURIDICA' ? 'Razón social de la empresa' : 'Nombre completo'}
          placeholder={
            selectedPersona === 'JURIDICA'
              ? 'Ej: Comercializadora Andina S.A.S.'
              : 'Ej: Mariana Vélez Restrepo'
          }
          register={register}
          error={errors.nombre}
          isTouched={touchedFields.nombre}
          isDirty={dirtyFields.nombre}
          filter={cleanCompanyName}
          required
        />

        <div className="asisco-modal__row">
          <FormField
            id="admin-reg-tipo-doc"
            name="tipoDocumento"
            label="Tipo de documento"
            as="select"
            options={DOC_TYPES}
            register={register}
            error={errors.tipoDocumento}
            isTouched={touchedFields.tipoDocumento}
            isDirty={dirtyFields.tipoDocumento}
          />

          <FormField
            id="admin-reg-documento"
            name="documento"
            label="Número de documento (sin puntos)"
            placeholder="Ej: 1053884120 o 900123456-1"
            inputMode="numeric"
            register={register}
            error={errors.documento}
            isTouched={touchedFields.documento}
            isDirty={dirtyFields.documento}
            filter={onlyNit}
            identifier
            required
          />
        </div>

        <div className="asisco-modal__row">
          <FormField
            id="admin-reg-correo"
            name="correo"
            label="Correo electrónico"
            type="email"
            placeholder="correo@ejemplo.co"
            register={register}
            error={errors.correo}
            isTouched={touchedFields.correo}
            isDirty={dirtyFields.correo}
            filter={cleanEmail}
            identifier
            required
          />

          <FormField
            id="admin-reg-celular"
            name="celular"
            label="Celular / Teléfono"
            placeholder="Ej: 3105550142"
            inputMode="numeric"
            register={register}
            error={errors.celular}
            isTouched={touchedFields.celular}
            isDirty={dirtyFields.celular}
            filter={onlyDigits}
            required
          />
        </div>

        <div className="asisco-modal__row">
          <FormField
            id="admin-reg-ciudad"
            name="ciudad"
            label="Ciudad"
            placeholder="Ej: Manizales"
            register={register}
            error={errors.ciudad}
            isTouched={touchedFields.ciudad}
            isDirty={dirtyFields.ciudad}
            filter={onlyLettersAndSpaces}
            required
          />

          {selectedTipo !== 'EN_ESPECIE' ? (
            <FormField
              id="admin-reg-medio-pago"
              name="medioPago"
              label="Medio de pago"
              as="select"
              options={PAYMENT_METHODS}
              register={register}
              error={errors.medioPago}
              isTouched={touchedFields.medioPago}
              isDirty={dirtyFields.medioPago}
            />
          ) : (
            <div />
          )}
        </div>

        {selectedTipo === 'EN_ESPECIE' ? (
          <FormField
            id="admin-reg-especie"
            name="descripcionEspecie"
            label="Descripción detallada de los bienes o insumos donados"
            placeholder="Ej: 15 colchones ortopédicos clínicos o 30 kits escolares"
            register={register}
            error={errors.descripcionEspecie}
            isTouched={touchedFields.descripcionEspecie}
            isDirty={dirtyFields.descripcionEspecie}
            required
          />
        ) : (
          <FormField
            id="admin-reg-monto"
            name="monto"
            label={
              selectedTipo === 'RECURRENTE_PADRINO'
                ? 'Cuota mensual del Plan Padrino (COP)'
                : 'Monto de la donación (COP)'
            }
            type="text"
            inputMode="numeric"
            placeholder="Ej: 100000"
            register={register}
            error={errors.monto}
            isTouched={touchedFields.monto}
            isDirty={dirtyFields.monto}
            filter={onlyDigits}
            required
          />
        )}

        <label className="asisco-modal__checkbox-row" htmlFor="admin-reg-cert">
          <input
            id="admin-reg-cert"
            type="checkbox"
            {...register('requiereCertificado')}
          />
          <span>
            El aportante solicita certificado tributario de donación (Art. 125-1 E.T. / Ley 1819)
          </span>
        </label>

        <footer className="asisco-modal__footer">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando en BD...' : 'Guardar donación'}
          </Button>
        </footer>
      </form>
    </NativeModalDialog>
  );
};
