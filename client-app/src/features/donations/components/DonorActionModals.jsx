import React, { useState } from 'react';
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
} from '../../../utils/inputFilters.js';
import './DonorActionModals.css';

const ADMIN_DONATION_MODALITIES = [
  { id: 'padrino', label: 'Plan Padrino (Mensual)' },
  { id: 'bono', label: 'Bono Solidario' },
  { id: 'unica', label: 'Donación Única' },
];

export const ContactDonorModal = ({ donor, onClose, onSend }) => {
  const [subject, setSubject] = useState(
    donor?.estado === 'pendiente'
      ? 'Recordatorio de tu apadrinamiento en ASISCO'
      : '¡Gracias por tu aporte a los programas de ASISCO!'
  );
  const [message, setMessage] = useState(
    donor?.estado === 'pendiente'
      ? `Hola ${donor?.nombre}, te escribimos desde la Asociación de Interés Social Comunitario ASISCO para acompañarte en la renovación de tu aporte mensual.`
      : `Hola ${donor?.nombre}, en nombre de todos los jóvenes y familias de ASISCO te agradecemos de corazón tu valiosa donación de ${donor?.montoFormateado}.`
  );

  if (!donor) return null;

  return (
    <div className="asisco-modal-backdrop" role="dialog" aria-modal="true">
      <div className="asisco-modal">
        <header className="asisco-modal__header">
          <div>
            <h3 className="asisco-modal__title">Enviar mensaje al donante</h3>
            <p className="asisco-modal__subtitle">
              Para: <strong>{donor.nombre}</strong> ({donor.correo})
            </p>
          </div>
          <button type="button" className="asisco-modal__close" onClick={onClose}>
            ✕
          </button>
        </header>

        <form
          className="asisco-modal__form"
          onSubmit={(e) => {
            e.preventDefault();
            onSend({ donor, subject, message });
          }}
        >
          <div className="asisco-modal__field">
            <label className="asisco-modal__label" htmlFor="contact-subject">Asunto</label>
            <input
              id="contact-subject"
              type="text"
              className="asisco-modal__input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          </div>

          <div className="asisco-modal__field">
            <label className="asisco-modal__label" htmlFor="contact-message">Mensaje</label>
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
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Enviar mensaje
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
};

export const RegisterDonationModal = ({ onClose, onRegister }) => {
  const {
    register,
    handleSubmit,
    formState: { errors, touchedFields, dirtyFields },
  } = useForm({
    resolver: zodResolver(adminRegisterDonationSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      nombre: '',
      correo: '',
      documento: '',
      monto: '100000',
      tipo: 'padrino',
    },
  });

  const onSubmit = (formData) => {
    const numericAmount = Number(formData.monto);
    const words = formData.nombre.trim().split(/\s+/);
    const iniciales =
      words.length >= 2
        ? `${words[0][0]}${words[1][0]}`.toUpperCase()
        : formData.nombre.slice(0, 2).toUpperCase();

    const tipoLabels = {
      padrino: 'Padrino',
      bono: 'Bono',
      unica: 'Única',
    };

    onRegister({
      id: `don-${Date.now()}`,
      iniciales,
      nombre: formData.nombre,
      correo: formData.correo,
      documento: formData.documento,
      tipoDocumento: formData.documento.includes('-') ? 'NIT' : 'CC',
      monto: numericAmount,
      montoFormateado: `$ ${numericAmount.toLocaleString('es-CO')}`,
      frecuencia: formData.tipo === 'padrino' ? '/mes' : '',
      fecha: new Date().toLocaleDateString('es-CO', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      tipo: formData.tipo,
      tipoLabel: tipoLabels[formData.tipo] || 'Única',
      estado: 'activo',
      estadoLabel: 'Activo',
    });
  };

  return (
    <div className="asisco-modal-backdrop" role="dialog" aria-modal="true">
      <div className="asisco-modal">
        <header className="asisco-modal__header">
          <div>
            <h3 className="asisco-modal__title">Registrar nueva donación</h3>
            <p className="asisco-modal__subtitle">
              Ingresa los datos del aportante o padrino para el registro administrativo.
            </p>
          </div>
          <button type="button" className="asisco-modal__close" onClick={onClose}>
            ✕
          </button>
        </header>

        <form className="asisco-modal__form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormField
            id="admin-reg-nombre"
            name="nombre"
            label="Nombre completo o razón social"
            placeholder="Ej: Mariana Vélez Restrepo"
            register={register}
            error={errors.nombre}
            isTouched={touchedFields.nombre}
            isDirty={dirtyFields.nombre}
            filter={cleanCompanyName}
            required
          />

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
              id="admin-reg-documento"
              name="documento"
              label="Documento (CC / NIT sin puntos)"
              placeholder="Ej: 1053884120"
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
              id="admin-reg-monto"
              name="monto"
              label="Monto (COP)"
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

            <FormField
              id="admin-reg-tipo"
              name="tipo"
              label="Modalidad de donación"
              as="select"
              options={ADMIN_DONATION_MODALITIES}
              register={register}
              error={errors.tipo}
              isTouched={touchedFields.tipo}
              isDirty={dirtyFields.tipo}
            />
          </div>

          <footer className="asisco-modal__footer">
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Guardar donación
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
};
