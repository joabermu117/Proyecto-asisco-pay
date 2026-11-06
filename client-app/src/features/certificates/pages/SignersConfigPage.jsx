import React, { useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import './SignersConfigPage.css';

const SignersConfigPage = ({
  signersConfig,
  annualGoalTarget = 60000000,
  onSaveSignersConfig,
  onSaveAnnualGoal,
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
  };

  return (
    <div className="asisco-config-page">
      <header className="asisco-config-page__header">
        <h1 className="asisco-config-page__title">
          Configuración Institucional
        </h1>
        <p className="asisco-config-page__subtitle">
          Administra los firmantes autorizados para certificados tributarios
          (Ley 1819 de 2016) y los parámetros anuales del dashboard.
        </p>
      </header>

      <form className="asisco-config-page__card" onSubmit={handleSubmit}>
        <div className="asisco-config-page__section">
          <h2 className="asisco-config-page__section-title">
            Meta Anual de Recaudación ({new Date().getFullYear()})
          </h2>
          <div className="asisco-config-page__grid">
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">
                Meta objetivo anual (COP)
              </label>
              <input
                type="number"
                min={1000000}
                step={1000000}
                className="asisco-config-page__input"
                value={goalAmount}
                onChange={(e) => setGoalAmount(e.target.value)}
                required
              />
            </div>
          </div>
        </div>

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
