// src/templates/emails/SponsorshipReminderEmail.tsx
import * as React from 'react';
import { Text, Heading, Button, Section, Link } from '@react-email/components';
import { EmailLayout } from './components/EmailLayout.js';

export interface SponsorshipReminderEmailProps {
  donorName?: string;
  amount?: number | string;
  frequency?: string;
  billingDay?: number;
  portalUrl?: string;
  manageUrl?: string;
}

export const SponsorshipReminderEmail: React.FC<SponsorshipReminderEmailProps> = ({
  donorName = 'Apreciado/a Padrino',
  amount = 0,
  frequency = 'Mensual',
  billingDay,
  portalUrl = 'http://localhost:5173/donar?tipo=padrino',
  manageUrl = 'http://localhost:5173/mi-cuenta?tab=padrino',
}) => {
  const formattedAmount =
    typeof amount === 'number'
      ? new Intl.NumberFormat('es-CO', {
          style: 'currency',
          currency: 'COP',
          maximumFractionDigits: 0,
        }).format(amount)
      : amount;

  const freqLabel = String(frequency).toUpperCase() === 'ANUAL' ? 'Anual' : 'Mensual';

  return (
    <EmailLayout
      previewText={`Recordatorio de tu aporte ${freqLabel.toLowerCase()} de ${formattedAmount} a la Fundación ASISCO UP`}
    >
      <Heading style={headingStyle}>¡Se aproxima tu aporte como Padrino ASISCO! 💛</Heading>

      <Text style={paragraphStyle}>
        Hola <strong>{donorName}</strong>,
      </Text>

      <Text style={paragraphStyle}>
        Te escribimos para recordarte con mucho cariño que ya llegó la fecha de tu aporte{' '}
        <strong>{freqLabel.toLowerCase()}</strong> dentro del <strong>Plan Padrino</strong> de la
        Fundación ASISCO UP.
      </Text>

      <Section style={cardStyle}>
        <Text style={cardTitleStyle}>Resumen de tu Plan Padrino:</Text>
        <Text style={cardItemStyle}>
          • <strong>Cuota programada:</strong>{' '}
          <span style={highlightStyle}>{formattedAmount}</span>
        </Text>
        <Text style={cardItemStyle}>
          • <strong>Frecuencia:</strong> {freqLabel}
        </Text>
        {billingDay ? (
          <Text style={cardItemStyle}>
            • <strong>Día de recordatorio:</strong> Día {billingDay}
          </Text>
        ) : null}
        <Text style={cardItemStyle}>
          • <strong>Modalidad:</strong> Recordatorio por correo (sin cobro automático)
        </Text>
      </Section>

      <Text style={paragraphStyle}>
        No hemos realizado ningún cobro automático a tu cuenta. Cuando desees hacer tu donación de
        forma segura a través de PSE, Nequi o tarjeta, solo haz clic en el siguiente botón:
      </Text>

      <Section style={buttonContainerStyle}>
        <Button style={buttonStyle} href={portalUrl}>
          Realizar mi aporte ahora
        </Button>
      </Section>

      <Text style={secondaryNoteStyle}>
        Si deseas ajustar el monto, cambiar la fecha, pausar tu apadrinamiento o activar de forma
        opcional el pago automático, puedes hacerlo en cualquier momento desde{' '}
        <Link href={manageUrl} style={linkStyle}>
          tu perfil en Mi Plan Padrino
        </Link>
        .
      </Text>

      <Text style={signatureStyle}>
        Gracias por acompañar el crecimiento y bienestar de nuestros participantes,
        <br />
        <strong>Fundación ASISCO UP · Manizales</strong>
      </Text>
    </EmailLayout>
  );
};

const headingStyle: React.CSSProperties = {
  fontSize: '22px',
  color: '#1b6d39',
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
  color: '#1b6d39',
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
  backgroundColor: '#1b6d39',
  color: '#ffffff',
  padding: '13px 26px',
  borderRadius: '8px',
  fontWeight: '600',
  fontSize: '15px',
  textDecoration: 'none',
  display: 'inline-block',
};

const secondaryNoteStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#64748b',
  lineHeight: '1.5',
  marginBottom: '16px',
};

const linkStyle: React.CSSProperties = {
  color: '#1b6d39',
  fontWeight: '600',
  textDecoration: 'underline',
};

const signatureStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#475569',
  borderTop: '1px solid #f1f5f9',
  paddingTop: '16px',
  marginTop: '20px',
  lineHeight: '1.5',
};
