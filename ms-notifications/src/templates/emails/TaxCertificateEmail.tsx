// src/templates/emails/TaxCertificateEmail.tsx
import * as React from 'react';
import { Text, Heading, Button, Section } from '@react-email/components';
import { EmailLayout } from './components/EmailLayout.js';

export interface TaxCertificateEmailProps {
  donorName?: string;
  certificateNumber?: string;
  amount?: number | string;
  signerName?: string;
  signerRole?: string;
  downloadUrl?: string;
}

export const TaxCertificateEmail: React.FC<TaxCertificateEmailProps> = ({
  donorName = 'Benefactor',
  certificateNumber = 'CERT-2026-0001',
  amount = 0,
  signerName = 'Revisor Fiscal Autorizado',
  signerRole = 'Revisor Fiscal · TP N° ...',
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
    <EmailLayout previewText={`Certificado Tributario de Donación ${certificateNumber} (Firmado)`}>
      <Heading style={headingStyle}>Certificado Tributario Firmado</Heading>

      <Text style={paragraphStyle}>Apreciado/a <strong>{donorName}</strong>,</Text>

      <Text style={paragraphStyle}>
        Nos complace informarte que tu <strong>Certificado Oficial de Donación</strong> para
        efectos de deducción tributaria (según los Artículos 125-1 y concordantes del Estatuto Tributario de Colombia)
        ha sido debidamente revisado, validado y <strong>firmado digitalmente por el Revisor Fiscal</strong> de la
        Fundación ASISCO UP.
      </Text>

      <Section style={cardStyle}>
        <Text style={cardItemStyle}>
          • <strong>N° Consecutivo:</strong> {certificateNumber}
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Valor Donado:</strong> {formattedAmount}
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Firmado por:</strong> {signerName} ({signerRole})
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Estado Legal:</strong> Válido y Firmado Digitalmente
        </Text>
      </Section>

      <Section style={buttonContainerStyle}>
        <Button style={buttonStyle} href={downloadUrl}>
          Descargar Certificado Tributario Oficial (PDF)
        </Button>
      </Section>

      <Text style={paragraphStyle}>
        Puedes presentar este documento como soporte idóneo ante la DIAN en tu próxima declaración de renta.
        También permanece resguardado y disponible 24/7 en tu portal de benefactor.
      </Text>

      <Text style={signatureStyle}>
        Atentamente,<br />
        <strong>Dirección Administrativa y Revisoría Fiscal</strong><br />
        Fundación ASISCO UP · NIT: 900.000.000-1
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
  backgroundColor: '#f0fdf4', // Tono verde éxito legal
  border: '1px solid #bbf7d0',
  borderRadius: '8px',
  padding: '16px',
  margin: '16px 0',
};

const cardItemStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#166534',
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

const signatureStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#64748b',
  borderTop: '1px solid #e2e8f0',
  paddingTop: '16px',
  marginTop: '20px',
  lineHeight: '1.5',
};
