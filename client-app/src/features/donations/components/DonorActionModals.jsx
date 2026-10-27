import React, { useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import './DonorActionModals.css';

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
            <label className="asisco-modal__label">Asunto</label>
            <input
              type="text"
              className="asisco-modal__input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          </div>

          <div className="asisco-modal__field">
            <label className="asisco-modal__label">Mensaje</label>
            <textarea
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
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [documento, setDocumento] = useState('');
  const [monto, setMonto] = useState('100000');
  const [tipo, setTipo] = useState('padrino');

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseInt(String(monto).replace(/[^\d]/g, ''), 10) || 50000;
    const words = nombre.trim().split(/\s+/);
    const iniciales =
      words.length >= 2
        ? `${words[0][0]}${words[1][0]}`.toUpperCase()
        : nombre.slice(0, 2).toUpperCase();

    const tipoLabels = {
      padrino: 'Padrino',
      bono: 'Bono',
      unica: 'Única',
    };

    onRegister({
      id: `don-${Date.now()}`,
      iniciales,
      nombre: nombre.trim(),
      correo: correo.trim(),
      documento: documento.trim() || '1.053.000.000',
      tipoDocumento: 'CC',
      monto: numericAmount,
      montoFormateado: `$ ${numericAmount.toLocaleString('es-CO')}`,
      frecuencia: tipo === 'padrino' ? '/mes' : '',
      fecha: '25 de oct de 2026',
      tipo,
      tipoLabel: tipoLabels[tipo] || 'Única',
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

        <form className="asisco-modal__form" onSubmit={handleSubmit}>
          <div className="asisco-modal__field">
            <label className="asisco-modal__label">Nombre completo o razón social</label>
            <input
              type="text"
              className="asisco-modal__input"
              placeholder="Ej: Mariana Vélez Restrepo"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </div>

          <div className="asisco-modal__row">
            <div className="asisco-modal__field">
              <label className="asisco-modal__label">Correo electrónico</label>
              <input
                type="email"
                className="asisco-modal__input"
                placeholder="correo@ejemplo.co"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                required
              />
            </div>

            <div className="asisco-modal__field">
              <label className="asisco-modal__label">Documento (CC / NIT)</label>
              <input
                type="text"
                className="asisco-modal__input"
                placeholder="1.053.884.120"
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="asisco-modal__row">
            <div className="asisco-modal__field">
              <label className="asisco-modal__label">Monto (COP)</label>
              <input
                type="number"
                min="5000"
                step="5000"
                className="asisco-modal__input"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                required
              />
            </div>

            <div className="asisco-modal__field">
              <label className="asisco-modal__label">Modalidad de donación</label>
              <select
                className="asisco-modal__input"
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
              >
                <option value="padrino">Plan Padrino (Mensual)</option>
                <option value="bono">Bono Solidario</option>
                <option value="unica">Donación Única</option>
              </select>
            </div>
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
