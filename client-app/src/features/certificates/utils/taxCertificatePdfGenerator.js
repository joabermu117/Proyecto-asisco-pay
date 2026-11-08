import {
  formatCopCurrency,
  numberToSpanishWords,
} from './numberToSpanishWords.js';
import {
  BANK_ACCOUNTS,
  getStoredSignersConfig,
  INITIAL_SIGNERS_CONFIG,
} from '../data/certificatesMock.js';

const SIGNATURE_META_PREFIX = 'ASISCO_SIG_V1:';

/**
 * Convierte un registro `CertificateSignersConfig` proveniente de PostgreSQL
 * al formato usado en el frontend (`signersConfig`).
 */
export function mapDbSignersConfigToFrontend(dbRow, fallback = INITIAL_SIGNERS_CONFIG) {
  if (!dbRow || typeof dbRow !== 'object') return fallback;
  return {
    ...fallback,
    revisorFiscal: {
      ...fallback.revisorFiscal,
      nombre: dbRow.nombre_revisor_fiscal || fallback.revisorFiscal.nombre,
      cargo: dbRow.cargo_revisor_fiscal || fallback.revisorFiscal.cargo,
      cedulaPlaceholder:
        dbRow.cedula_revisor_fiscal || fallback.revisorFiscal.cedulaPlaceholder,
      tarjetaProfesionalPlaceholder:
        dbRow.tarjeta_profesional_revisor_fiscal ||
        fallback.revisorFiscal.tarjetaProfesionalPlaceholder,
      firmaImagen:
        dbRow.firma_revisor_fiscal_imagen || fallback.revisorFiscal.firmaImagen,
    },
    representanteLegal: {
      ...fallback.representanteLegal,
      nombre:
        dbRow.nombre_representante_legal || fallback.representanteLegal.nombre,
      cargo:
        dbRow.cargo_representante_legal || fallback.representanteLegal.cargo,
      cedulaPlaceholder:
        dbRow.cedula_representante_legal ||
        fallback.representanteLegal.cedulaPlaceholder,
      firmaImagen:
        dbRow.firma_representante_legal_imagen ||
        fallback.representanteLegal.firmaImagen,
    },
  };
}

/**
 * Procesa y optimiza una foto de firma subida por el usuario (PNG, JPG, WebP, SVG)
 * devolviendo un DataURL compacto listo para incrustar en certificados y persistir en BD.
 */
export function processSignatureImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No se seleccionó ningún archivo de imagen.'));
      return;
    }

    if (!file.type.startsWith('image/')) {
      reject(new Error('El archivo debe ser una imagen válida (PNG, JPG, WebP o SVG).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de la firma.'));
    reader.onload = (e) => {
      const rawDataUrl = e.target?.result;
      if (typeof rawDataUrl !== 'string') {
        reject(new Error('Formato de imagen inválido.'));
        return;
      }

      if (file.type === 'image/svg+xml') {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('No se pudo procesar la imagen de la firma.'));
      img.onload = () => {
        const maxWidth = 460;
        const maxHeight = 160;
        let width = img.width || 320;
        let height = img.height || 110;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const optimizedDataUrl = canvas.toDataURL('image/png', 0.92);
        resolve(optimizedDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Empaqueta la foto de la firma y los datos de los firmantes en un string para `url_archivo`
 * al momento en que el Revisor Fiscal firma el certificado.
 */
export function encodeSignatureMetadata(signersConfig) {
  const cfg = signersConfig || getStoredSignersConfig();
  const payload = {
    rfNombre: cfg?.revisorFiscal?.nombre || INITIAL_SIGNERS_CONFIG.revisorFiscal.nombre,
    rfCedula:
      cfg?.revisorFiscal?.cedulaPlaceholder ||
      INITIAL_SIGNERS_CONFIG.revisorFiscal.cedulaPlaceholder,
    rfTarjeta:
      cfg?.revisorFiscal?.tarjetaProfesionalPlaceholder ||
      INITIAL_SIGNERS_CONFIG.revisorFiscal.tarjetaProfesionalPlaceholder,
    rfFirma:
      cfg?.revisorFiscal?.firmaImagen ||
      INITIAL_SIGNERS_CONFIG.revisorFiscal.firmaImagen,
    rlNombre:
      cfg?.representanteLegal?.nombre ||
      INITIAL_SIGNERS_CONFIG.representanteLegal.nombre,
    rlCedula:
      cfg?.representanteLegal?.cedulaPlaceholder ||
      INITIAL_SIGNERS_CONFIG.representanteLegal.cedulaPlaceholder,
    rlFirma:
      cfg?.representanteLegal?.firmaImagen ||
      INITIAL_SIGNERS_CONFIG.representanteLegal.firmaImagen,
  };

  try {
    return `${SIGNATURE_META_PREFIX}${JSON.stringify(payload)}`;
  } catch {
    return payload.rfFirma || null;
  }
}

/**
 * Decodifica los datos e imágenes de firma almacenados en `cert.url_archivo` o usa la configuración institucional actual.
 */
export function decodeSignatureMetadata(urlArchivo, fallbackSignersConfig) {
  const baseCfg = fallbackSignersConfig || getStoredSignersConfig();
  const result = {
    externalPdfUrl: null,
    revisorFiscal: {
      nombre: baseCfg.revisorFiscal.nombre,
      cargo: baseCfg.revisorFiscal.cargo || 'Revisor Fiscal',
      cedula: baseCfg.revisorFiscal.cedulaPlaceholder,
      tarjetaProfesional: baseCfg.revisorFiscal.tarjetaProfesionalPlaceholder,
      firmaImagen: baseCfg.revisorFiscal.firmaImagen,
    },
    representanteLegal: {
      nombre: baseCfg.representanteLegal.nombre,
      cargo: baseCfg.representanteLegal.cargo || 'Representante Legal',
      cedula: baseCfg.representanteLegal.cedulaPlaceholder,
      firmaImagen: baseCfg.representanteLegal.firmaImagen,
    },
    entidad: baseCfg.entidad || INITIAL_SIGNERS_CONFIG.entidad,
  };

  if (typeof urlArchivo === 'string' && urlArchivo.trim().length > 0) {
    const trimmed = urlArchivo.trim();
    if (trimmed.startsWith(SIGNATURE_META_PREFIX)) {
      try {
        const parsed = JSON.parse(trimmed.slice(SIGNATURE_META_PREFIX.length));
        if (parsed.rfNombre) result.revisorFiscal.nombre = parsed.rfNombre;
        if (parsed.rfCedula) result.revisorFiscal.cedula = parsed.rfCedula;
        if (parsed.rfTarjeta) result.revisorFiscal.tarjetaProfesional = parsed.rfTarjeta;
        if (parsed.rfFirma !== undefined) result.revisorFiscal.firmaImagen = parsed.rfFirma;
        if (parsed.rlNombre) result.representanteLegal.nombre = parsed.rlNombre;
        if (parsed.rlCedula) result.representanteLegal.cedula = parsed.rlCedula;
        if (parsed.rlFirma !== undefined) result.representanteLegal.firmaImagen = parsed.rlFirma;
      } catch {
        // Fallback a configuración base
      }
    } else if (trimmed.startsWith('data:image/')) {
      result.revisorFiscal.firmaImagen = trimmed;
    } else if (/^https?:\/\//i.test(trimmed)) {
      result.externalPdfUrl = trimmed;
    }
  }

  return result;
}

/**
 * Genera y abre el Certificado Tributario Oficial de Donación (Ley 1819 de 2016 / Art. 125-1 y 257 E.T.)
 * con la firma digital (imagen) del Revisor Fiscal pegada en el documento.
 */
export function downloadTaxCertificatePdf({
  consecutivo,
  donorName,
  donorDocType = 'CC',
  donorDocNumber = '',
  donationType = 'Dinero',
  amount = 0,
  goodsDescription = '',
  inKindDescription = '',
  accountId = 'davivienda-corriente',
  fiscalPeriod,
  periodo,
  donationDate,
  fechaDonacion,
  signatureDate,
  fechaFirma,
  verificationCode,
  isSigned = true,
  nombreContador,
  cedulaContador,
  tarjetaProfesionalContador,
  firmaContadorImagen,
  urlArchivo,
  signersConfig,
}) {
  const decoded = decodeSignatureMetadata(urlArchivo, signersConfig);

  if (decoded.externalPdfUrl) {
    window.open(decoded.externalPdfUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  const numericAmount = Number(amount || 0);
  const formattedAmount = formatCopCurrency(numericAmount);
  const amountInWords = numberToSpanishWords(numericAmount);
  const safeConsecutivo = consecutivo || `TRIB-${new Date().getFullYear()}-001`;
  const safeVerification = verificationCode || `ASC-${safeConsecutivo}`;
  const effectiveGoodsDesc = goodsDescription || inKindDescription || '';
  const effectiveDonationDate = donationDate || fechaDonacion || '';
  const effectiveSignatureDate = signatureDate || fechaFirma || null;

  const selectedAccount =
    BANK_ACCOUNTS.find((acc) => acc.id === accountId) || BANK_ACCOUNTS[0];

  const rfNombre = nombreContador || decoded.revisorFiscal.nombre;
  const rfCedula = cedulaContador || decoded.revisorFiscal.cedula || '75.084.221';
  const rfTarjeta =
    tarjetaProfesionalContador || decoded.revisorFiscal.tarjetaProfesional || '145892-T';
  const rfFirmaImg = firmaContadorImagen || decoded.revisorFiscal.firmaImagen;

  const rlNombre = decoded.representanteLegal.nombre;
  const rlCedula = decoded.representanteLegal.cedula || '30.294.118';
  const rlFirmaImg = decoded.representanteLegal.firmaImagen;
  const entidad = decoded.entidad;

  const isEspecie =
    String(donationType).toUpperCase() === 'ESPECIE' ||
    String(donationType).toUpperCase() === 'EN_ESPECIE';

  const docTypeLabel =
    String(donorDocType).toUpperCase() === 'NIT'
      ? 'NIT No.'
      : 'cédula de ciudadanía No.';

  const parsedSignDate = effectiveSignatureDate
    ? new Date(effectiveSignatureDate)
    : new Date();
  const validSignDate = Number.isNaN(parsedSignDate.getTime())
    ? new Date()
    : parsedSignDate;

  const expDay = validSignDate.getDate();
  const expMonth = validSignDate.toLocaleDateString('es-CO', { month: 'long' });
  const expYear = validSignDate.getFullYear();
  const safePeriod = String(fiscalPeriod || periodo || expYear);

  const htmlContent = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Certificado Tributario de Donación ${safeConsecutivo} - ASISCO</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Georgia', 'Times New Roman', serif;
      color: #1c2821;
      background: #f2f5f3;
      padding: 28px 16px;
    }
    .actions {
      max-width: 780px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: 'Segoe UI', system-ui, sans-serif;
    }
    .status-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 99px;
      font-size: 12.5px;
      font-weight: 700;
      background: ${isSigned ? '#e6f4ec' : '#fff6e5'};
      color: ${isSigned ? '#155d36' : '#9a5b00'};
      border: 1px solid ${isSigned ? '#b7dfc6' : '#f3d49b'};
    }
    .print-btn {
      background: #1b5e3a;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 10px 20px;
      font-weight: 700;
      cursor: pointer;
      font-size: 13.5px;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #d5e2da;
      border-radius: 12px;
      padding: 48px 54px;
      box-shadow: 0 10px 30px rgba(17, 50, 32, 0.08);
      position: relative;
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #1b5e3a;
      padding-bottom: 18px;
      margin-bottom: 28px;
      font-family: 'Segoe UI', system-ui, sans-serif;
    }
    .org-brand {
      max-width: 70%;
    }
    .org-title {
      font-size: 18px;
      font-weight: 800;
      color: #1b5e3a;
      letter-spacing: -0.01em;
    }
    .org-sub {
      font-size: 12px;
      color: #4e6356;
      margin-top: 4px;
      line-height: 1.45;
    }
    .consecutivo-box {
      text-align: right;
      background: #f5faf7;
      border: 1px solid #c7dfd0;
      border-radius: 8px;
      padding: 8px 14px;
    }
    .consecutivo-label {
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #3b6e52;
      font-weight: 700;
      display: block;
    }
    .consecutivo-num {
      font-size: 16px;
      font-weight: 800;
      color: #123f26;
    }
    .body-text p {
      font-size: 14.2px;
      line-height: 1.72;
      text-align: justify;
      margin-bottom: 14px;
      color: #1f2d24;
    }
    .certifica-heading {
      text-align: center;
      font-family: 'Segoe UI', system-ui, sans-serif;
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0.18em;
      color: #1b5e3a;
      margin: 22px 0;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 44px;
      margin-top: 42px;
      padding-top: 12px;
      font-family: 'Segoe UI', system-ui, sans-serif;
    }
    .sig-block {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
    }
    .sig-image-wrap {
      height: 76px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      margin-bottom: 4px;
      width: 100%;
    }
    .sig-image {
      max-height: 72px;
      max-width: 220px;
      object-fit: contain;
    }
    .sig-pending {
      font-size: 11.5px;
      color: #9a5b00;
      font-style: italic;
      padding-bottom: 10px;
    }
    .sig-line {
      width: 100%;
      max-width: 250px;
      border-top: 1.5px solid #23382b;
      margin-bottom: 8px;
    }
    .sig-name {
      font-size: 13.5px;
      font-weight: 700;
      color: #16261c;
    }
    .sig-meta {
      font-size: 12px;
      color: #4f6356;
      margin-top: 2px;
    }
    .sig-role {
      font-size: 12px;
      font-weight: 700;
      color: #1b5e3a;
      margin-top: 2px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .doc-footer {
      margin-top: 34px;
      padding-top: 14px;
      border-top: 1px solid #dfe8e2;
      display: flex;
      justify-content: space-between;
      font-family: 'Segoe UI', system-ui, sans-serif;
      font-size: 11.5px;
      color: #5b6e62;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .actions { display: none; }
      .sheet { box-shadow: none; border: none; padding: 20px 28px; }
    }
  </style>
</head>
<body>
  <div class="actions">
    <span class="status-tag">
      ${isSigned ? '✓ Certificado Tributario Firmado por Revisor Fiscal' : '⏳ Borrador / Pendiente de Firma'}
    </span>
    <button class="print-btn" onclick="window.print()">Imprimir / Guardar como PDF</button>
  </div>

  <div class="sheet">
    <header class="doc-header">
      <div class="org-brand">
        <div class="org-title">${entidad.nombreCompleto}</div>
        <div class="org-sub">
          NIT: ${entidad.nit} · Registro ESAL ${entidad.esalNumero} (${entidad.libroRegistro})<br/>
          ${entidad.ciudad} · Certificado Tributario de Donación (Art. 125-1 y 257 E.T.)
        </div>
      </div>
      <div class="consecutivo-box">
        <span class="consecutivo-label">Consecutivo Oficial</span>
        <strong class="consecutivo-num">${safeConsecutivo}</strong>
      </div>
    </header>

    <div class="body-text">
      <p>
        El suscrito Contador Público <strong>${rfNombre}</strong>, identificado con la
        cédula de ciudadanía No. <strong>${rfCedula}</strong> y portador de la tarjeta
        profesional No. <strong>${rfTarjeta}</strong>, en calidad de Revisor Fiscal de la
        <strong>${entidad.nombreCompleto}</strong>, con NIT <strong>${entidad.nit}</strong>,
        organización sin ánimo de lucro con personería jurídica reconocida por la Cámara de
        Comercio de Manizales, Caldas, en ejercicio de la facultad conferida por los
        artículos 434 y 144 del Decreto 2150 de 1995 y de su Decreto Reglamentario 427 de
        1996 y el Decreto 019 de 2012, constituida por acta 0000001 del 12 de junio de 2004,
        otorgada en Asamblea Constitutiva, inscrita el 21 de septiembre de 2004, en el libro I,
        ${entidad.libroRegistro}, con el No. del ESAL ${entidad.esalNumero}.
      </p>

      <h3 class="certifica-heading">CERTIFICA</h3>

      ${
        !isEspecie
          ? `<p>
              Que la Asociación de Interés Social Comunitario ASISCO ha recibido de
              <strong>${String(donorName || 'DONANTE ASISCO').toUpperCase()}</strong>, identificado(a) con
              ${docTypeLabel} <strong>${donorDocNumber || '—'}</strong>, la suma de
              <strong>${amountInWords} (${formattedAmount})</strong>, a título de donación
              consignada en la cuenta <strong>${selectedAccount.tipoCuenta} No. ${selectedAccount.numeroCuenta}</strong>
              del banco <strong>${selectedAccount.banco}</strong>, durante el periodo fiscal
              <strong>${safePeriod}</strong>${effectiveDonationDate ? ` (fecha de aporte: ${effectiveDonationDate})` : ''}.
            </p>`
          : `<p>
              Que la Asociación de Interés Social Comunitario ASISCO ha recibido en calidad de
              donación en especie de <strong>${String(donorName || 'DONANTE ASISCO').toUpperCase()}</strong>,
              identificado(a) con ${docTypeLabel} <strong>${donorDocNumber || '—'}</strong>, los bienes
              consistentes en <strong>${effectiveGoodsDesc || 'bienes donados en especie'}</strong>,
              avaluados comercialmente en la suma de <strong>${amountInWords} (${formattedAmount})</strong>,
              recibidos a satisfacción durante el periodo fiscal <strong>${safePeriod}</strong>.
            </p>`
      }

      <p>
        Que la Asociación maneja con establecimientos financieros autorizados los ingresos
        provenientes de las donaciones recibidas.
      </p>

      <p>
        Que la Asociación ha presentado oportunamente su declaración de ingresos y patrimonio / renta.
      </p>

      <p>
        Que los recursos de esta donación fueron destinados exclusivamente para los programas
        sociales que la ASOCIACIÓN DE INTERÉS SOCIAL COMUNITARIO ASISCO desarrolla en la ciudad
        de Manizales en apoyo a las personas con síndrome de Down y sus familias, tales como
        programas de educación no formal, estimulación temprana y programas deportivos,
        recreativos y culturales.
      </p>

      <p>
        De conformidad con lo dispuesto en la Ley 1819 del 29 de diciembre de 2016 y los
        artículos 125-1, 125-2, 125-3 y 257 del Estatuto Tributario, este certificado constituye
        soporte válido para la aplicación del descuento tributario sobre el impuesto de renta.
      </p>

      <p>
        Se expide y firma digitalmente en ${entidad.ciudad}, a los <strong>${expDay}</strong> días
        del mes de <strong>${expMonth} de ${expYear}</strong>.
      </p>
    </div>

    <div class="signatures">
      <div class="sig-block">
        <div class="sig-image-wrap">
          ${
            isSigned && rfFirmaImg
              ? `<img src="${rfFirmaImg}" alt="Firma Revisor Fiscal" class="sig-image" />`
              : `<span class="sig-pending">Pendiente de firma del Revisor Fiscal</span>`
          }
        </div>
        <div class="sig-line"></div>
        <div class="sig-name">${rfNombre}</div>
        <div class="sig-meta">C.C. No. ${rfCedula} · T.P. No. ${rfTarjeta}</div>
        <div class="sig-role">${decoded.revisorFiscal.cargo}</div>
      </div>

      <div class="sig-block">
        <div class="sig-image-wrap">
          ${
            isSigned && rlFirmaImg
              ? `<img src="${rlFirmaImg}" alt="Firma Representante Legal" class="sig-image" />`
              : `<span class="sig-pending">Pendiente de firma</span>`
          }
        </div>
        <div class="sig-line"></div>
        <div class="sig-name">${rlNombre}</div>
        <div class="sig-meta">C.C. No. ${rlCedula}</div>
        <div class="sig-role">${decoded.representanteLegal.cargo}</div>
      </div>
    </div>

    <footer class="doc-footer">
      <span>Código de verificación: <strong>${safeVerification}</strong></span>
      <span>Estado: <strong>${isSigned ? 'FIRMADO DIGITALMENTE POR REVISOR FISCAL' : 'PENDIENTE DE FIRMA'}</strong></span>
    </footer>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=880,height=940');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } else {
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Certificado-Tributario-${safeConsecutivo}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}
