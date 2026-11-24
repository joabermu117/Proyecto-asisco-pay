import {
  formatCopCurrency,
  numberToSpanishWords,
} from '../../certificates/utils/numberToSpanishWords.js';
import { ORGANIZATION_INFO } from '../constants/donationOptions.js';

const OFFICIAL_ORG_INFO = {
  fullName: 'Fundación ASISCO UP · Asociación de Interés Social Comunitario',
  nit: '830.500.388-9',
  address: 'Calle 58 #23 a 30, Manizales, Caldas',
  phone: '300 267 50 41 (fijo 891 69 88)',
  email: 'asisco.triunfos@gmail.com',
};

/**
 * Genera y abre la ventana de impresión/guardado en PDF del Comprobante de Pago Oficial de ASISCO.
 */
export function downloadDonationReceiptPdf({
  receiptNumber,
  reference,
  issueDate,
  donationTypeLabel,
  paymentMethod,
  amount,
  donorName,
  donorDocType,
  donorDocNumber,
  donorEmail,
  donorCity,
  donorPhone,
  wantsCertificate,
  taxCertificateNumber,
}) {
  const formattedAmount = formatCopCurrency(amount);
  const amountInWords = numberToSpanishWords(amount);
  const safeReceiptNum = receiptNumber || 'COMP-2026-0001';
  const safeRef = reference || 'ASISCO-MON-DIRECT';

  const formattedDate = issueDate
    ? new Date(issueDate).toLocaleDateString('es-CO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('es-CO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

  const htmlContent = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Comprobante de Pago ${safeReceiptNum} - ASISCO</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      color: #1c2b22;
      background: #f4f6f4;
      padding: 32px 16px;
    }
    .sheet {
      max-width: 740px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #d7e3dc;
      border-radius: 14px;
      padding: 40px 44px;
      box-shadow: 0 8px 28px rgba(17, 61, 39, 0.08);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #1b5e3a;
      padding-bottom: 20px;
      margin-bottom: 24px;
    }
    .org-title {
      font-size: 20px;
      font-weight: 800;
      color: #1b5e3a;
      letter-spacing: -0.02em;
    }
    .org-meta {
      font-size: 12.5px;
      color: #4f6356;
      margin-top: 4px;
      line-height: 1.5;
    }
    .badge-box {
      text-align: right;
      background: #eef6f1;
      border: 1px solid #c3dfd0;
      border-radius: 10px;
      padding: 10px 16px;
    }
    .badge-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #2e6b49;
      font-weight: 700;
    }
    .badge-num {
      font-size: 16px;
      font-weight: 800;
      color: #13462b;
      margin-top: 2px;
    }
    .status-pill {
      display: inline-block;
      margin-top: 6px;
      background: #1b5e3a;
      color: #ffffff;
      font-size: 10.5px;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 99px;
      letter-spacing: 0.04em;
    }
    .amount-banner {
      background: #f7faf8;
      border: 1px solid #dce8e0;
      border-radius: 12px;
      padding: 18px 22px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .amount-label {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #52665a;
      font-weight: 700;
    }
    .amount-words {
      font-size: 13px;
      color: #2f4438;
      margin-top: 4px;
      font-weight: 600;
    }
    .amount-value {
      font-size: 28px;
      font-weight: 800;
      color: #1b5e3a;
    }
    .section-title {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #52665a;
      font-weight: 700;
      margin-bottom: 10px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px 24px;
      margin-bottom: 24px;
      padding: 16px 20px;
      border: 1px solid #e4ece7;
      border-radius: 10px;
    }
    .field-label {
      font-size: 11.5px;
      color: #64776b;
    }
    .field-value {
      font-size: 14px;
      font-weight: 600;
      color: #1c2b22;
      margin-top: 2px;
    }
    .tax-note {
      background: #fff8ee;
      border: 1px solid #f3d7ad;
      color: #6e4710;
      padding: 14px 18px;
      border-radius: 10px;
      font-size: 12.5px;
      line-height: 1.5;
      margin-bottom: 24px;
    }
    .footer {
      border-top: 1px solid #e2ebe5;
      padding-top: 16px;
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: #64776b;
    }
    .actions {
      max-width: 740px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .print-btn {
      background: #1b5e3a;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-weight: 700;
      cursor: pointer;
      font-size: 13.5px;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { box-shadow: none; border: none; padding: 16px; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="actions">
    <button class="print-btn" onclick="window.print()">Imprimir / Guardar como PDF</button>
  </div>
  <div class="sheet">
    <header class="header">
      <div>
        <div class="org-title">${OFFICIAL_ORG_INFO.fullName}</div>
        <div class="org-meta">
          NIT: ${OFFICIAL_ORG_INFO.nit} · Entidad Sin Ánimo de Lucro (ESAL)<br/>
          ${OFFICIAL_ORG_INFO.address}<br/>
          Tel: ${OFFICIAL_ORG_INFO.phone} · ${OFFICIAL_ORG_INFO.email}
        </div>
      </div>
      <div class="badge-box">
        <div class="badge-label">Comprobante de Pago</div>
        <div class="badge-num">${safeReceiptNum}</div>
        <span class="status-pill">APROBADA</span>
      </div>
    </header>

    <div class="amount-banner">
      <div>
        <div class="amount-label">Valor total del aporte recibido</div>
        <div class="amount-words">${amountInWords}</div>
      </div>
      <div class="amount-value">${formattedAmount}</div>
    </div>

    <div class="section-title">Datos del aportante / benefactor</div>
    <div class="grid">
      <div>
        <div class="field-label">Nombre o Razón Social</div>
        <div class="field-value">${donorName || 'Donante ASISCO'}</div>
      </div>
      <div>
        <div class="field-label">Documento de Identificación</div>
        <div class="field-value">${(donorDocType || 'CC').toUpperCase()} ${donorDocNumber || ''}</div>
      </div>
      <div>
        <div class="field-label">Correo Electrónico</div>
        <div class="field-value">${donorEmail || '-'}</div>
      </div>
      <div>
        <div class="field-label">Ciudad / Teléfono</div>
        <div class="field-value">${donorCity || 'Manizales'}${donorPhone ? ` · ${donorPhone}` : ''}</div>
      </div>
    </div>

    <div class="section-title">Detalles de la transacción</div>
    <div class="grid">
      <div>
        <div class="field-label">Referencia de Transacción</div>
        <div class="field-value">${safeRef}</div>
      </div>
      <div>
        <div class="field-label">Fecha de Emisión</div>
        <div class="field-value">${formattedDate}</div>
      </div>
      <div>
        <div class="field-label">Modalidad de Donación</div>
        <div class="field-value">${donationTypeLabel || 'Donación única'}</div>
      </div>
      <div>
        <div class="field-label">Canal / Medio de Pago</div>
        <div class="field-value">${paymentMethod || 'PSE / Pasarela Digital'}</div>
      </div>
    </div>

    <div class="tax-note">
      ${
        wantsCertificate
          ? `<strong>Certificado Tributario Solicitado${taxCertificateNumber ? ` (${taxCertificateNumber})` : ''}:</strong> Este comprobante soporta el recibo inmediato de tu pago. Tu certificado oficial de donación para deducción en declaración de renta (Art. 125-1 E.T.) ya quedó radicado en estado <em>Pendiente de firma del Revisor Fiscal</em> y será remitido a tu correo <strong>${donorEmail || ''}</strong>.`
          : `<strong>Nota Legal:</strong> Este documento constituye el soporte oficial de recibo de pago de tu aporte voluntario destinado a los programas sociales de la Fundación ASISCO UP.`
      }
    </div>

    <footer class="footer">
      <span>Documento generado electrónicamente por Asisco Pay</span>
      <span>Código de verificación: ${safeReceiptNum}</span>
    </footer>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=850,height=900');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } else {
    // Fallback: descargar archivo HTML/imprimible si el bloqueador de popups impide abrir ventana
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Comprobante-${safeReceiptNum}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}
