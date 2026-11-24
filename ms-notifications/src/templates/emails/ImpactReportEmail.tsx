// src/templates/emails/ImpactReportEmail.tsx
import * as React from 'react';
import { Text, Heading, Button, Section, Img } from '@react-email/components';
import { EmailLayout } from './components/EmailLayout.js';

export interface ImpactReportEmailProps {
  donorName?: string;
  reportTitle?: string;
  summary?: string;
  initiativeTitle?: string;
  coverImageUrl?: string;
  reportUrl?: string;
}

export const ImpactReportEmail: React.FC<ImpactReportEmailProps> = ({
  donorName = 'Apreciado/a Benefactor',
  reportTitle = 'Informe de Impacto y Logros Comunitarios',
  summary = 'Gracias a tu constante generosidad, hemos culminado un nuevo ciclo de talleres artísticos y acompañamiento familiar.',
  initiativeTitle = 'Talleres Artísticos ASISCO UP',
  coverImageUrl,
  reportUrl = 'http://localhost:5173/impacto',
}) => {
  return (
    <EmailLayout previewText={`Nuevo Reporte de Impacto: ${reportTitle} - ASISCO UP`}>
      <Heading style={headingStyle}>Informe de Impacto y Rendición de Cuentas</Heading>

      <Text style={paragraphStyle}>Hola <strong>{donorName}</strong>,</Text>

      <Text style={paragraphStyle}>
        La transparencia y la rendición de cuentas son pilares en la Fundación ASISCO UP.
        Nos emociona compartir contigo los frutos directos de tus aportes en la iniciativa{' '}
        <strong>{initiativeTitle}</strong>:
      </Text>

      <Section style={cardStyle}>
        <Heading as="h3" style={reportTitleStyle}>
          {reportTitle}
        </Heading>
        {coverImageUrl && (
          <Img
            src={coverImageUrl}
            alt={reportTitle}
            width="100%"
            style={imageStyle}
          />
        )}
        <Text style={summaryStyle}>{summary}</Text>
      </Section>

      <Section style={buttonContainerStyle}>
        <Button style={buttonStyle} href={reportUrl}>
          Ver Informe Completo con Fotos y Evidencias
        </Button>
      </Section>

      <Text style={footerNoteStyle}>
        Tú eres parte fundamental de esta transformación comunitaria. Gracias por seguir creyendo en nosotros.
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

const reportTitleStyle: React.CSSProperties = {
  fontSize: '16px',
  fontWeight: '700',
  color: '#0f766e',
  margin: '0 0 10px',
};

const imageStyle: React.CSSProperties = {
  borderRadius: '6px',
  maxHeight: '260px',
  objectFit: 'cover' as const,
  marginBottom: '12px',
};

const summaryStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#475569',
  lineHeight: '1.6',
  margin: '0',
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
  fontSize: '13px',
  color: '#64748b',
  textAlign: 'center' as const,
  marginTop: '16px',
};
