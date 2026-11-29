import React, { useState, useEffect } from 'react';
import Button from '../../../components/ui/Button.jsx';
import { useAuth } from '../../auth/context/AuthContext.jsx';
import {
  isUserAdmin,
  isUserRevisorFiscal,
} from '../../auth/constants/roles.js';
import {
  cleanWhatsAppNumber,
  DEFAULT_WHATSAPP_NUMBER,
} from '../../donations/services/donationsStorage.js';
import {
  DEFAULT_REVISOR_SIGNATURE_DATA_URL,
  DEFAULT_REP_LEGAL_SIGNATURE_DATA_URL,
} from '../data/certificatesMock.js';
import { processSignatureImageFile } from '../utils/taxCertificatePdfGenerator.js';
import './SignersConfigPage.css';

const SignersConfigPage = ({
  signersConfig,
  whatsappNumber,
  onSaveSignersConfig,
  onSaveWhatsApp,
}) => {
  const { user } = useAuth();
  const isOnlyRevisor = isUserRevisorFiscal(user) && !isUserAdmin(user);
  const [revisorNombre, setRevisorNombre] = useState(
    signersConfig.revisorFiscal.nombre
  );
  const [revisorCedula, setRevisorCedula] = useState(
    signersConfig.revisorFiscal.cedulaPlaceholder
  );
  const [revisorTarjeta, setRevisorTarjeta] = useState(
    signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder
  );
  const [revisorFirma, setRevisorFirma] = useState(
    signersConfig.revisorFiscal.firmaImagen ?? DEFAULT_REVISOR_SIGNATURE_DATA_URL
  );

  const [repNombre, setRepNombre] = useState(
    signersConfig.representanteLegal.nombre
  );
  const [repCedula, setRepCedula] = useState(
    signersConfig.representanteLegal.cedulaPlaceholder
  );
  const [repFirma, setRepFirma] = useState(
    signersConfig.representanteLegal.firmaImagen ?? DEFAULT_REP_LEGAL_SIGNATURE_DATA_URL
  );

  const [uploadError, setUploadError] = useState('');
  const [whatsappVal, setWhatsappVal] = useState(
    whatsappNumber !== undefined ? whatsappNumber : DEFAULT_WHATSAPP_NUMBER
  );

  useEffect(() => {
    if (signersConfig?.revisorFiscal) {
      setRevisorNombre(signersConfig.revisorFiscal.nombre || '');
      setRevisorCedula(signersConfig.revisorFiscal.cedulaPlaceholder || '');
      setRevisorTarjeta(signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder || '');
      if (signersConfig.revisorFiscal.firmaImagen) {
        setRevisorFirma(signersConfig.revisorFiscal.firmaImagen);
      }
    }
    if (signersConfig?.representanteLegal) {
      setRepNombre(signersConfig.representanteLegal.nombre || '');
      setRepCedula(signersConfig.representanteLegal.cedulaPlaceholder || '');
      if (signersConfig.representanteLegal.firmaImagen) {
        setRepFirma(signersConfig.representanteLegal.firmaImagen);
      }
    }
  }, [signersConfig]);

  useEffect(() => {
    if (whatsappNumber !== undefined) {
      setWhatsappVal(whatsappNumber);
    }
  }, [whatsappNumber]);

  const handleSignatureUpload = async (e, targetSigner) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await processSignatureImageFile(file);
      if (targetSigner === 'revisor') {
        setRevisorFirma(dataUrl);
      } else {
        setRepFirma(dataUrl);
      }
    } catch (err) {
      setUploadError(err.message || 'No se pudo cargar la imagen de la firma.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveSignersConfig({
      ...signersConfig,
      revisorFiscal: {
        ...signersConfig.revisorFiscal,
        nombre: revisorNombre.trim(),
        cedulaPlaceholder: revisorCedula.trim(),
        tarjetaProfesionalPlaceholder: revisorTarjeta.trim(),
        firmaImagen: revisorFirma,
      },
      representanteLegal: {
        ...signersConfig.representanteLegal,
        nombre: repNombre.trim(),
        cedulaPlaceholder: repCedula.trim(),
        firmaImagen: repFirma,
      },
    });

    if (!isOnlyRevisor && onSaveWhatsApp) {
      onSaveWhatsApp(whatsappVal);
    }
  };

  return (
    <div className="asisco-config-page">
      <header className="asisco-config-page__header">
        <h1 className="asisco-config-page__title">
          {isOnlyRevisor
            ? 'Mi Firma y Datos de Revisoría Fiscal'
            : 'Configuración Institucional'}
        </h1>
        <p className="asisco-config-page__subtitle">
          {isOnlyRevisor
            ? 'Actualiza tus datos profesionales y la imagen de tu firma digital para los certificados tributarios (Ley 1819 de 2016).'
            : 'Administra los datos e imágenes de firma digital del Revisor Fiscal y Representante Legal para los certificados tributarios (Ley 1819 de 2016), así como el canal de contacto por WhatsApp. Las metas de recaudo se gestionan en la pestaña Iniciativas.'}
        </p>
      </header>

      <form className="asisco-config-page__card" onSubmit={handleSubmit}>
        {/* Sección WhatsApp Institucional (solo Admin) */}
        {!isOnlyRevisor && (
          <div className="asisco-config-page__section">
            <h2 className="asisco-config-page__section-title">
              Canal de Atención WhatsApp
            </h2>
            <div className="asisco-config-page__grid asisco-config-page__grid--single">
              <div className="asisco-config-page__field asisco-config-page__field--with-hint">
                <label className="asisco-config-page__label" htmlFor="config-whatsapp-number">
                  Número de WhatsApp de la Fundación
                </label>
                <input
                  id="config-whatsapp-number"
                  type="text"
                  className="asisco-config-page__input"
                  placeholder="Ej: 3002675041"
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
        )}
        {/* Sección 3: Revisor Fiscal y Foto de Firma Digital */}
        <div className="asisco-config-page__section">
          <h2 className="asisco-config-page__section-title">
            Revisor Fiscal (Firmante de Certificados Tributarios)
          </h2>
          <div className="asisco-config-page__grid asisco-config-page__grid--three">
            <div className="asisco-config-page__field asisco-config-page__field--primary">
              <label className="asisco-config-page__label" htmlFor="revisor-nombre">
                Nombre completo del Revisor Fiscal
              </label>
              <input
                id="revisor-nombre"
                type="text"
                className="asisco-config-page__input"
                value={revisorNombre}
                onChange={(e) => setRevisorNombre(e.target.value)}
                required
              />
            </div>
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label" htmlFor="revisor-cedula">
                Cédula de ciudadanía
              </label>
              <input
                id="revisor-cedula"
                type="text"
                className="asisco-config-page__input"
                value={revisorCedula}
                onChange={(e) => setRevisorCedula(e.target.value)}
                required
              />
            </div>
            <div className="asisco-config-page__field">
              <label className="asisco-config-page__label" htmlFor="revisor-tarjeta">
                Tarjeta Profesional (Contador Público)
              </label>
              <input
                id="revisor-tarjeta"
                type="text"
                className="asisco-config-page__input"
                value={revisorTarjeta}
                onChange={(e) => setRevisorTarjeta(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Cargador y vista previa de la foto de la firma del Revisor Fiscal */}
          <div className="asisco-config-page__signature-upload">
            <div className="asisco-config-page__signature-controls">
              <span className="asisco-config-page__label">
                Foto de la firma digital del Revisor Fiscal
              </span>
              <span className="asisco-config-page__hint">
                Sube una foto o imagen escaneada de la firma (recomendado PNG con fondo blanco o transparente).
                Esta firma se estampará automáticamente cada vez que el Revisor Fiscal firme un comprobante para convertirlo en certificado tributario.
              </span>
              {uploadError && (
                <span className="asisco-config-page__error">{uploadError}</span>
              )}
              <div className="asisco-config-page__signature-btn-row">
                <label className="asisco-config-page__file-label">
                  Subir foto de firma (PNG / JPG)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="asisco-config-page__file-input"
                    onChange={(e) => handleSignatureUpload(e, 'revisor')}
                  />
                </label>
              </div>
            </div>

            <div className="asisco-config-page__signature-preview-card">
              <div className="asisco-config-page__signature-img-box">
                {revisorFirma ? (
                  <img
                    src={revisorFirma}
                    alt="Firma del Revisor Fiscal"
                    className="asisco-config-page__signature-img"
                  />
                ) : (
                  <span className="asisco-config-page__signature-empty">
                    Sin imagen de firma
                  </span>
                )}
              </div>
              <div className="asisco-config-page__signature-line" />
              <span className="asisco-config-page__signature-name">
                {revisorNombre || 'Revisor Fiscal'}
              </span>
              <span className="asisco-config-page__signature-meta">
                C.C. {revisorCedula} · T.P. {revisorTarjeta}
              </span>
            </div>
          </div>
        </div>

        {/* Sección Representante Legal y Foto de Firma (solo Admin) */}
        {!isOnlyRevisor && (
          <div className="asisco-config-page__section">
            <h2 className="asisco-config-page__section-title">
              Representante Legal
            </h2>
            <div className="asisco-config-page__grid asisco-config-page__grid--two">
              <div className="asisco-config-page__field">
                <label className="asisco-config-page__label" htmlFor="rep-nombre">
                  Nombre completo
                </label>
                <input
                  id="rep-nombre"
                  type="text"
                  className="asisco-config-page__input"
                  value={repNombre}
                  onChange={(e) => setRepNombre(e.target.value)}
                  required
                />
              </div>
              <div className="asisco-config-page__field">
                <label className="asisco-config-page__label" htmlFor="rep-cedula">
                  Cédula de ciudadanía
                </label>
                <input
                  id="rep-cedula"
                  type="text"
                  className="asisco-config-page__input"
                  value={repCedula}
                  onChange={(e) => setRepCedula(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="asisco-config-page__signature-upload">
              <div className="asisco-config-page__signature-controls">
                <span className="asisco-config-page__label">
                  Foto de la firma del Representante Legal
                </span>
                <span className="asisco-config-page__hint">
                  Imagen de la firma que acompaña al Revisor Fiscal en los certificados expedidos.
                </span>
                <div className="asisco-config-page__signature-btn-row">
                  <label className="asisco-config-page__file-label">
                    Subir foto de firma (PNG / JPG)
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="asisco-config-page__file-input"
                      onChange={(e) => handleSignatureUpload(e, 'representante')}
                    />
                  </label>
                </div>
              </div>

              <div className="asisco-config-page__signature-preview-card">
                <div className="asisco-config-page__signature-img-box">
                  {repFirma ? (
                    <img
                      src={repFirma}
                      alt="Firma del Representante Legal"
                      className="asisco-config-page__signature-img"
                    />
                  ) : (
                    <span className="asisco-config-page__signature-empty">
                      Sin imagen de firma
                    </span>
                  )}
                </div>
                <div className="asisco-config-page__signature-line" />
                <span className="asisco-config-page__signature-name">
                  {repNombre || 'Representante Legal'}
                </span>
                <span className="asisco-config-page__signature-meta">
                  C.C. {repCedula}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="asisco-config-page__actions">
          <Button type="submit" variant="primary" size="lg">
            {isOnlyRevisor
              ? 'Guardar datos y firma digital'
              : 'Guardar configuración institucional y firmas'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SignersConfigPage;
