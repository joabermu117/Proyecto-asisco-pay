// src/templates/emails/PaymentReceiptEmail.tsx
import * as React from 'react';
import { Text, Heading, Button, Section } from '@react-email/components';
import { EmailLayout } from './components/EmailLayout.js';

export interface PaymentReceiptEmailProps {
  donorName?: string;
  receiptNumber?: string;
  amount?: number | string;
  paymentMethod?: string;
  issueDate?: string;
  downloadUrl?: string;
}

export const PaymentReceiptEmail: React.FC<PaymentReceiptEmailProps> = ({
  donorName = 'Donante',
  receiptNumber = 'REC-2026-0001',
  amount = 0,
  paymentMethod = 'Wompi (PSE / Tarjeta)',
  issueDate = new Date().toLocaleDateString('es-CO'),
  downloadUrl = 'http://localhost:5173/mi-cuenta?tab=certificados',
}) => {
  const formattedAmount =
    typeof amount === 'number'
      ? new Intl.NumberFormat('es-CO', {
          style: 'currency',
          currency: 'COP',
          maximumFractionDigits: 0,
        }).format(amount)
      : amount;

  return (
    <EmailLayout previewText={`Comprobante de Pago ${receiptNumber} - Fundación ASISCO UP`}>
      <Heading style={headingStyle}>Comprobante de Pago Oficial</Heading>

      <Text style={paragraphStyle}>Estimado/a <strong>{donorName}</strong>,</Text>

      <Text style={paragraphStyle}>
        Adjuntamos y ponemos a tu disposición el comprobante de pago oficial emitido por la
        Fundación ASISCO UP correspondiente a tu transacción reciente.
      </Text>

      <Section style={cardStyle}>
        <Text style={cardItemStyle}>
          • <strong>N° de Comprobante:</strong> {receiptNumber}
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Fecha de Emisión:</strong> {issueDate}
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Monto Pagado:</strong> {formattedAmount}
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Medio de Pago:</strong> {paymentMethod}
        </Text>
      </Section>

      <Section style={buttonContainerStyle}>
        <Button style={buttonStyle} href={downloadUrl}>
          Descargar Comprobante en PDF
        </Button>
      </Section>

      <Text style={footerNoteStyle}>
        Si solicitaste certificado de donación tributario para deducción de renta (Art. 125-1 E.T.),
        recibirás una notificación adicional tan pronto sea validado y firmado por nuestro Revisor Fiscal.
      </Text>
    </EmailLayout>
  );
};

const headingStyle: React.CSSProperties = {
  fontSize: '20px',
  color: '#0f766e',
  fontWeight: '700',
  marginBottom: '16px',
};

const paragraphStyle: React.CSSProperties = {
  fontSize: '15px',
  color: '#334155',
  lineHeight: '1.6',
  marginBottom: '14px',
};

const cardStyle: React.CSSProperties = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '16px',
  margin: '16px 0',
};

const cardItemStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#475569',
  margin: '4px 0',
};

const buttonContainerStyle: React.CSSProperties = {
  textAlign: 'center' as const,
  margin: '24px 0',
};

const buttonStyle: React.CSSProperties = {
  backgroundColor: '#0d9488',
  color: '#ffffff',
  padding: '12px 24px',
  borderRadius: '8px',
  fontWeight: '600',
  fontSize: '14px',
  textDecoration: 'none',
  display: 'inline-block',
};

const footerNoteStyle: React.CSSProperties = {
  fontSize: '12px',
  color: '#64748b',
  lineHeight: '1.5',
  fontStyle: 'italic',
};
