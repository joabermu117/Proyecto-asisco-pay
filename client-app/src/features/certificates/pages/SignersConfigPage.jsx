import React, { useState, useEffect } from 'react';
import Button from '../../../components/ui/Button.jsx';
import {
  getStoredWhatsApp,
  saveStoredWhatsApp,
  cleanWhatsAppNumber,
} from '../../donations/services/donationsStorage.js';
import './SignersConfigPage.css';

const SignersConfigPage = ({
  signersConfig,
  annualGoalTarget = 60000000,
  whatsappNumber,
  onSaveSignersConfig,
  onSaveAnnualGoal,
  onSaveWhatsApp,
}) => {
  const [revisorNombre, setRevisorNombre] = useState(
    signersConfig.revisorFiscal.nombre
  );
  const [revisorCedula, setRevisorCedula] = useState(
    signersConfig.revisorFiscal.cedulaPlaceholder
  );
  const [revisorTarjeta, setRevisorTarjeta] = useState(
    signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder
  );
  const [repNombre, setRepNombre] = useState(
    signersConfig.representanteLegal.nombre
  );
  const [repCedula, setRepCedula] = useState(
    signersConfig.representanteLegal.cedulaPlaceholder
  );
  const [goalAmount, setGoalAmount] = useState(annualGoalTarget);
  const [whatsappVal, setWhatsappVal] = useState(() =>
    whatsappNumber !== undefined ? whatsappNumber : getStoredWhatsApp()
  );

  useEffect(() => {
    if (annualGoalTarget) {
      setGoalAmount(annualGoalTarget);
    }
  }, [annualGoalTarget]);

  useEffect(() => {
    if (whatsappNumber !== undefined) {
      setWhatsappVal(whatsappNumber);
    }
  }, [whatsappNumber]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveSignersConfig({
      ...signersConfig,
      revisorFiscal: {
        ...signersConfig.revisorFiscal,
        nombre: revisorNombre,
        cedulaPlaceholder: revisorCedula,
        tarjetaProfesionalPlaceholder: revisorTarjeta,
      },
      representanteLegal: {
        ...signersConfig.representanteLegal,
        nombre: repNombre,
        cedulaPlaceholder: repCedula,
      },
    });

    if (onSaveAnnualGoal && Number(goalAmount) > 0) {
      onSaveAnnualGoal(Number(goalAmount));
    }

    if (onSaveWhatsApp) {
      onSaveWhatsApp(whatsappVal);
    } else {
      saveStoredWhatsApp(whatsappVal);
    }
  };

  return (
    <div className="asisco-config-page">
      <header className="asisco-config-page__header">
        <h1 className="asisco-config-page__title">
          Configuración Institucional
        </h1>
        <p className="asisco-config-page__subtitle">
          Administra los firmantes autorizados para certificados tributarios
          (Ley 1819 de 2016), los parámetros anuales del dashboard y canales de contacto.
        </p>
      </header>

      <form className="asisco-config-page__card" onSubmit={handleSubmit}>
        {/* Sección 1: Meta Anual */}
        <div className="asisco-config-page__section">
          <h2 className="asisco-config-page__section-title">
            Meta Anual de Recaudación ({new Date().getFullYear()})
          </h2>
          <div className="asisco-config-page__grid">
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label" htmlFor="config-goal-amount">
                Meta objetivo anual (COP)
              </label>
              <input
                id="config-goal-amount"
                type="number"
                min={1000000}
                step={1000000}
                className="asisco-config-page__input"
                value={goalAmount}
                onChange={(e) => setGoalAmount(e.target.value)}
                required
              />
              <span className="asisco-config-page__hint">
                Este valor se proyecta en la barra de meta pública en la página principal.
              </span>
            </div>
          </div>
        </div>

        {/* Sección 2: WhatsApp Institucional */}
        <div className="asisco-config-page__section">
          <h2 className="asisco-config-page__section-title">
            Canal de Atención WhatsApp
          </h2>
          <div className="asisco-config-page__grid">
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label" htmlFor="config-whatsapp-number">
                Número de WhatsApp de la Fundación
              </label>
              <input
                id="config-whatsapp-number"
                type="text"
                className="asisco-config-page__input"
                placeholder="Ej: 3104567890 o 573104567890"
                value={whatsappVal}
                onChange={(e) => setWhatsappVal(e.target.value)}
                required
              />
              <span className="asisco-config-page__hint">
                Enlace generado para el botón de la página principal: https://wa.me/{cleanWhatsAppNumber(whatsappVal)}
              </span>
            </div>
          </div>
        </div>

        {/* Sección 3: Revisor Fiscal */}
        <div className="asisco-config-page__section">
          <h2 className="asisco-config-page__section-title">Revisor Fiscal</h2>
          <div className="asisco-config-page__grid">
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">
                Nombre completo
              </label>
              <input
                type="text"
                className="asisco-config-page__input"
                value={revisorNombre}
                onChange={(e) => setRevisorNombre(e.target.value)}
                required
              />
            </div>
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">
                Cédula de ciudadanía
              </label>
              <input
                type="text"
                className="asisco-config-page__input"
                value={revisorCedula}
                onChange={(e) => setRevisorCedula(e.target.value)}
                required
              />
            </div>
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">
                Tarjeta Profesional
              </label>
              <input
                type="text"
                className="asisco-config-page__input"
                value={revisorTarjeta}
                onChange={(e) => setRevisorTarjeta(e.target.value)}
                required
              />
            </div>
          </div>
        </div>

        {/* Sección 4: Representante Legal */}
        <div className="asisco-config-page__section">
          <h2 className="asisco-config-page__section-title">
            Representante Legal
          </h2>
          <div className="asisco-config-page__grid">
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">
                Nombre completo
              </label>
              <input
                type="text"
                className="asisco-config-page__input"
                value={repNombre}
                onChange={(e) => setRepNombre(e.target.value)}
                required
              />
            </div>
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">
                Cédula de ciudadanía
              </label>
              <input
                type="text"
                className="asisco-config-page__input"
                value={repCedula}
                onChange={(e) => setRepCedula(e.target.value)}
                required
              />
            </div>
          </div>
        </div>

        <div className="asisco-config-page__actions">
          <Button type="submit" variant="primary" size="lg">
            Guardar configuración institucional
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SignersConfigPage;
