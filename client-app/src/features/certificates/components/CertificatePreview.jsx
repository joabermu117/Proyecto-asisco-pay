import React from 'react';
import AsiscoLogo from '../../../components/ui/AsiscoLogo.jsx';
import {
  formatCopCurrency,
  numberToSpanishWords,
} from '../utils/numberToSpanishWords.js';
import {
  BANK_ACCOUNTS,
  DEFAULT_REVISOR_SIGNATURE_DATA_URL,
  DEFAULT_REP_LEGAL_SIGNATURE_DATA_URL,
} from '../data/certificatesMock.js';
import {
  decodeSignatureMetadata,
  downloadTaxCertificatePdf,
} from '../utils/taxCertificatePdfGenerator.js';
import './CertificatePreview.css';

const CertificatePreview = ({ formData, signersConfig }) => {
  const valorEnLetras = numberToSpanishWords(formData.valorNumerico);
  const valorFormateado = formatCopCurrency(formData.valorNumerico);

  const selectedAccount =
    BANK_ACCOUNTS.find((acc) => acc.id === formData.cuentaId) || BANK_ACCOUNTS[0];

  const docTypeLabel =
    formData.tipoDocumento === 'NIT'
      ? 'NIT No.'
      : 'cédula de ciudadanía No.';

  const decoded = decodeSignatureMetadata(formData.url_archivo, signersConfig);
  const rfNombre =
    formData.nombre_contador ||
    signersConfig?.revisorFiscal?.nombre ||
    decoded.revisorFiscal.nombre;
  const rfCedula =
    formData.cedula_contador ||
    signersConfig?.revisorFiscal?.cedulaPlaceholder ||
    decoded.revisorFiscal.cedula;
  const rfTarjeta =
    formData.tarjeta_profesional_contador ||
    signersConfig?.revisorFiscal?.tarjetaProfesionalPlaceholder ||
    decoded.revisorFiscal.tarjetaProfesional;
  const rfFirma =
    formData.firma_contador_imagen ||
    signersConfig?.revisorFiscal?.firmaImagen ||
    decoded.revisorFiscal.firmaImagen ||
    DEFAULT_REVISOR_SIGNATURE_DATA_URL;

  const rlNombre =
    signersConfig?.representanteLegal?.nombre ||
    decoded.representanteLegal.nombre;
  const rlCedula =
    signersConfig?.representanteLegal?.cedulaPlaceholder ||
    decoded.representanteLegal.cedula;
  const rlFirma =
    signersConfig?.representanteLegal?.firmaImagen ||
    decoded.representanteLegal.firmaImagen ||
    DEFAULT_REP_LEGAL_SIGNATURE_DATA_URL;

  const now = formData.fecha_firma ? new Date(formData.fecha_firma) : new Date();
  const validDate = Number.isNaN(now.getTime()) ? new Date() : now;
  const expDay = validDate.getDate();
  const expMonth = validDate.toLocaleDateString('es-CO', { month: 'long' });
  const expYear = validDate.getFullYear();

  const handleDownloadPdf = () => {
    downloadTaxCertificatePdf({
      consecutivo: formData.consecutivoAsignar || formData.numero,
      donorName: formData.donante,
      donorDocType: formData.tipoDocumento,
      donorDocNumber: formData.documentoCompleto,
      donationType: formData.tipo,
      amount: formData.valorNumerico,
      goodsDescription: formData.descripcionBienes || formData.valorOBienes,
      accountId: formData.cuentaId,
      fiscalPeriod: formData.periodo,
      donationDate: formData.fechaDonacion,
      signatureDate: formData.fecha_firma || new Date().toISOString(),
      verificationCode: formData.codigoVerificacion,
      isSigned: true,
      nombreContador: rfNombre,
      cedulaContador: rfCedula,
      tarjetaProfesionalContador: rfTarjeta,
      firmaContadorImagen: rfFirma,
      urlArchivo: formData.url_archivo,
      signersConfig,
    });
  };

  return (
    <section className="asisco-cert-preview" aria-label="Vista previa del certificado">
      <div className="asisco-cert-preview__top-bar">
        <h2 className="asisco-cert-preview__heading">
          VISTA PREVIA DEL CERTIFICADO CON FIRMA DIGITAL
        </h2>
        <button
          type="button"
          className="asisco-cert-preview__pdf-btn"
          onClick={handleDownloadPdf}
        >
          Descargar / Imprimir PDF
        </button>
      </div>

      <div className="asisco-cert-preview__sheet">
        {/* Encabezado del documento */}
        <header className="asisco-cert-preview__doc-header">
          <AsiscoLogo showSubtitle size="sm" />
          <div className="asisco-cert-preview__consecutivo">
            <span className="asisco-cert-preview__consecutivo-label">Consecutivo</span>
            <strong className="asisco-cert-preview__consecutivo-num">
              {formData.consecutivoAsignar}
            </strong>
          </div>
        </header>

        {/* Cuerpo legal */}
        <div className="asisco-cert-preview__body">
          <p>
            El suscrito Contador Público{' '}
            <strong>{rfNombre}</strong>, identificado con la
            cédula No.{' '}
            <mark className="asisco-cert-preview__placeholder">
              {rfCedula}
            </mark>
            , con tarjeta profesional No.{' '}
            <mark className="asisco-cert-preview__placeholder">
              {rfTarjeta}
            </mark>
            , en calidad de Revisor Fiscal de la{' '}
            <strong>{signersConfig.entidad.nombreCompleto}</strong>, con NIT{' '}
            <strong>{signersConfig.entidad.nit}</strong>, organización sin ánimo de lucro
            con personería jurídica reconocida por la Cámara de Comercio de Manizales,
            Caldas, en ejercicio de la facultad conferida por los artículos 434 y 144 del
            Decreto 2150 de 1995 y de su Decreto Reglamentario 427 de 1996 y el Decreto
            019 de 2012, constituida por acta 0000001 del 12 de junio de 2004, otorgada
            en Asamblea Constitutiva, inscrita el 21 de septiembre de 2004, en el libro I,{' '}
            {signersConfig.entidad.libroRegistro}, con el No. del ESAL{' '}
            {signersConfig.entidad.esalNumero}.
          </p>

          <h3 className="asisco-cert-preview__certifica-title">CERTIFICA</h3>

          {formData.tipo === 'Dinero' ? (
            <p>
              Que la Asociación de Interés Social Comunitario ASISCO ha recibido de{' '}
              <strong>{(formData.donante || '').toUpperCase()}</strong>, con{' '}
              {docTypeLabel} <strong>{formData.documentoCompleto}</strong>, la suma de{' '}
              <strong>
                {valorEnLetras} ({valorFormateado})
              </strong>
              , donación consignada en la cuenta{' '}
              <strong>
                {selectedAccount.tipoCuenta} No. {selectedAccount.numeroCuenta}
              </strong>{' '}
              del banco <strong>{selectedAccount.banco}</strong>, durante el periodo
              fiscal <strong>{formData.periodo}</strong>.
            </p>
          ) : (
            <p>
              Que la Asociación de Interés Social Comunitario ASISCO ha recibido en
              calidad de donación en especie de{' '}
              <strong>{(formData.donante || '').toUpperCase()}</strong>, con{' '}
              {docTypeLabel} <strong>{formData.documentoCompleto}</strong>, los bienes
              consistentes en{' '}
              <strong>
                {formData.descripcionBienes || formData.valorOBienes || 'bienes en especie'}
              </strong>
              , avaluados comercialmente en la suma de{' '}
              <strong>
                {valorEnLetras} ({valorFormateado})
              </strong>
              , recibidos a satisfacción durante el periodo fiscal{' '}
              <strong>{formData.periodo}</strong>.
            </p>
          )}

          <p>
            Que la Asociación maneja con establecimientos financieros autorizados los
            ingresos por donaciones.
          </p>

          <p>Que la Asociación ha presentado anualmente la declaración de renta.</p>

          <p>
            Que los recursos de esta donación fueron destinados para los programas
            sociales que la ASOCIACIÓN DE INTERÉS SOCIAL COMUNITARIO ASISCO desarrolla en
            la ciudad de Manizales en apoyo a las personas con síndrome de Down y sus
            familias, como programas de educación no formal, programas de estimulación
            temprana y programas deportivos, recreativos y culturales.
          </p>

          <p>
            De conformidad con lo dispuesto en la Ley 1819 de diciembre 29 de 2016, en
            cuanto a deducciones y descuentos tributarios en el impuesto a la renta.
          </p>

          <p>
            Se expide este certificado de donación a los <strong>{expDay}</strong> días del mes
            de <strong>{expMonth} de {expYear}</strong>.
          </p>
        </div>

        {/* Firmas con imagen estampada */}
        <div className="asisco-cert-preview__signatures">
          <div className="asisco-cert-preview__signature-block">
            <div className="asisco-cert-preview__signature-img-wrap">
              {rfFirma && (
                <img
                  src={rfFirma}
                  alt={`Firma de ${rfNombre}`}
                  className="asisco-cert-preview__signature-img"
                />
              )}
            </div>
            <div className="asisco-cert-preview__signature-line" />
            <p className="asisco-cert-preview__signer-name">
              {rfNombre}
            </p>
            <p className="asisco-cert-preview__signer-meta">
              CC. No.{' '}
              <mark className="asisco-cert-preview__placeholder">
                {rfCedula}
              </mark>{' '}
              · T.P.{' '}
              <mark className="asisco-cert-preview__placeholder">
                {rfTarjeta}
              </mark>
            </p>
            <p className="asisco-cert-preview__signer-role">
              {signersConfig.revisorFiscal.cargo}
            </p>
          </div>

          <div className="asisco-cert-preview__signature-block">
            <div className="asisco-cert-preview__signature-img-wrap">
              {rlFirma && (
                <img
                  src={rlFirma}
                  alt={`Firma de ${rlNombre}`}
                  className="asisco-cert-preview__signature-img"
                />
              )}
            </div>
            <div className="asisco-cert-preview__signature-line" />
            <p className="asisco-cert-preview__signer-name">
              {rlNombre}
            </p>
            <p className="asisco-cert-preview__signer-meta">
              CC. No.{' '}
              <mark className="asisco-cert-preview__placeholder">
                {rlCedula}
              </mark>
            </p>
            <p className="asisco-cert-preview__signer-role">
              {signersConfig.representanteLegal.cargo}
            </p>
          </div>
        </div>

        {/* Pie de verificación */}
        <footer className="asisco-cert-preview__footer">
          Código de verificación:{' '}
          <strong>{formData.codigoVerificacion || 'ASC-013-2026-7F3K'}</strong> ·
          Verificable en www.asiscocup.org/certificados
        </footer>
      </div>
    </section>
  );
};

export default CertificatePreview;
