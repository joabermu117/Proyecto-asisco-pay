// src/templates/emails/DonationThankYouEmail.tsx
import * as React from 'react';
import { Text, Heading, Button, Section } from '@react-email/components';
import { EmailLayout } from './components/EmailLayout.js';

export interface DonationThankYouEmailProps {
  donorName?: string;
  amount?: number | string;
  reference?: string;
  initiativeTitle?: string;
  portalUrl?: string;
}

export const DonationThankYouEmail: React.FC<DonationThankYouEmailProps> = ({
  donorName = 'Apreciado/a Donante',
  amount = 0,
  reference = 'ASISCO-REF',
  initiativeTitle = 'Iniciativa Comunitaria ASISCO',
  portalUrl = 'http://localhost:5173/mi-cuenta',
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
    <EmailLayout previewText={`¡Gracias por tu donación de ${formattedAmount}!`}>
      <Heading style={headingStyle}>¡Gracias por hacer la diferencia! 💙</Heading>

      <Text style={paragraphStyle}>Hola <strong>{donorName}</strong>,</Text>

      <Text style={paragraphStyle}>
        Queremos expresarte nuestra más profunda gratitud. Tu valioso aporte de{' '}
        <span style={highlightStyle}>{formattedAmount}</span> ha sido recibido con
        éxito en la Fundación ASISCO UP bajo la referencia <code>{reference}</code>.
      </Text>

      <Section style={cardStyle}>
        <Text style={cardTitleStyle}>Detalle de tu Aporte:</Text>
        <Text style={cardItemStyle}>
          • <strong>Destino:</strong> {initiativeTitle}
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Monto Aportado:</strong> {formattedAmount}
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Referencia:</strong> {reference}
        </Text>
      </Section>

      <Text style={paragraphStyle}>
        Gracias a personas y empresas solidarias como tú, seguimos financiando talleres de
        formación artística, danza y acompañamiento psicosocial integral para niños, jóvenes
        y familias que más lo necesitan.
      </Text>

      <Section style={buttonContainerStyle}>
        <Button style={buttonStyle} href={portalUrl}>
          Ver mis donaciones y certificados
        </Button>
      </Section>

      <Text style={signatureStyle}>
        Con inmensa gratitud,<br />
        <strong>Equipo Directivo y Beneficiarios · Fundación ASISCO UP</strong>
      </Text>
    </EmailLayout>
  );
};

const headingStyle: React.CSSProperties = {
  fontSize: '22px',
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

const highlightStyle: React.CSSProperties = {
  fontWeight: '700',
  color: '#0d9488',
};

const cardStyle: React.CSSProperties = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '16px',
  margin: '20px 0',
};

const cardTitleStyle: React.CSSProperties = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#1e293b',
  margin: '0 0 8px',
};

const cardItemStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#475569',
  margin: '4px 0',
};

const buttonContainerStyle: React.CSSProperties = {
  textAlign: 'center' as const,
  margin: '28px 0',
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
  fontSize: '14px',
  color: '#475569',
  borderTop: '1px solid #f1f5f9',
  paddingTop: '16px',
  marginTop: '20px',
  lineHeight: '1.5',
};
