import React, { useState } from 'react';
import Button from '../../../components/ui/Button.jsx';
import './SignersConfigPage.css';

const SignersConfigPage = ({ signersConfig, onSaveSignersConfig }) => {
  const [revisorNombre, setRevisorNombre] = useState(signersConfig.revisorFiscal.nombre);
  const [revisorCedula, setRevisorCedula] = useState(
    signersConfig.revisorFiscal.cedulaPlaceholder
  );
  const [revisorTarjeta, setRevisorTarjeta] = useState(
    signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder
  );
  const [repNombre, setRepNombre] = useState(signersConfig.representanteLegal.nombre);
  const [repCedula, setRepCedula] = useState(
    signersConfig.representanteLegal.cedulaPlaceholder
  );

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
  };

  return (
    <div className="asisco-config-page">
      <header className="asisco-config-page__header">
        <h1 className="asisco-config-page__title">Configuración Institucional</h1>
        <p className="asisco-config-page__subtitle">
          Administra los datos de los firmantes autorizados para los certificados tributarios
          (Ley 1819 de 2016).
        </p>
      </header>

      <form className="asisco-config-page__card" onSubmit={handleSubmit}>
        <div className="asisco-config-page__section">
          <h2 className="asisco-config-page__section-title">Revisor Fiscal</h2>
          <div className="asisco-config-page__grid">
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">Nombre completo</label>
              <input
                type="text"
                className="asisco-config-page__input"
                value={revisorNombre}
                onChange={(e) => setRevisorNombre(e.target.value)}
                required
              />
            </div>
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">Cédula de ciudadanía</label>
              <input
                type="text"
                className="asisco-config-page__input"
                value={revisorCedula}
                onChange={(e) => setRevisorCedula(e.target.value)}
                required
              />
            </div>
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">Tarjeta Profesional</label>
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
          <h2 className="asisco-config-page__section-title">Representante Legal</h2>
          <div className="asisco-config-page__grid">
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">Nombre completo</label>
              <input
                type="text"
                className="asisco-config-page__input"
                value={repNombre}
                onChange={(e) => setRepNombre(e.target.value)}
                required
              />
            </div>
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label">Cédula de ciudadanía</label>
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
            Guardar configuración de firmantes
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SignersConfigPage;
