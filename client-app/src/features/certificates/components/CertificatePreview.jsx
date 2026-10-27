import React from 'react';
import AsiscoLogo from '../../../components/ui/AsiscoLogo.jsx';
import {
  formatCopCurrency,
  numberToSpanishWords,
} from '../utils/numberToSpanishWords.js';
import { BANK_ACCOUNTS } from '../data/certificatesMock.js';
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

  return (
    <section className="asisco-cert-preview" aria-label="Vista previa del certificado">
      <h2 className="asisco-cert-preview__heading">VISTA PREVIA</h2>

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
            <strong>{signersConfig.revisorFiscal.nombre}</strong>, identificado con la
            cédula No.{' '}
            <mark className="asisco-cert-preview__placeholder">
              {signersConfig.revisorFiscal.cedulaPlaceholder}
            </mark>
            , con tarjeta profesional No.{' '}
            <mark className="asisco-cert-preview__placeholder">
              {signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder}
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
            Se expide este certificado de donación a los <strong>20</strong> días del mes
            de <strong>octubre de 2026</strong>.
          </p>
        </div>

        {/* Firmas */}
        <div className="asisco-cert-preview__signatures">
          <div className="asisco-cert-preview__signature-block">
            <div className="asisco-cert-preview__signature-line" />
            <p className="asisco-cert-preview__signer-name">
              {signersConfig.revisorFiscal.nombre}
            </p>
            <p className="asisco-cert-preview__signer-meta">
              CC. No.{' '}
              <mark className="asisco-cert-preview__placeholder">
                {signersConfig.revisorFiscal.cedulaPlaceholder}
              </mark>
            </p>
            <p className="asisco-cert-preview__signer-role">
              {signersConfig.revisorFiscal.cargo}
            </p>
          </div>

          <div className="asisco-cert-preview__signature-block">
            <div className="asisco-cert-preview__signature-line" />
            <p className="asisco-cert-preview__signer-name">
              {signersConfig.representanteLegal.nombre}
            </p>
            <p className="asisco-cert-preview__signer-meta">
              CC. No.{' '}
              <mark className="asisco-cert-preview__placeholder">
                {signersConfig.representanteLegal.cedulaPlaceholder}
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
