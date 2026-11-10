// src/templates/emails/components/EmailLayout.tsx
import * as React from 'react';
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Hr,
  Link,
} from '@react-email/components';

interface EmailLayoutProps {
  children: React.ReactNode;
  previewText?: string;
}

export const EmailLayout: React.FC<EmailLayoutProps> = ({
  children,
  previewText,
}) => {
  return (
    <Html lang="es">
      <Head />
      <Body style={mainStyle}>
        <Container style={containerStyle}>
          {/* Header Institucional ASISCO UP */}
          <Section style={headerStyle}>
            <Text style={logoTextStyle}>ASISCO UP</Text>
            <Text style={subHeaderStyle}>
              Fundación de Interés Social Comunitario
            </Text>
          </Section>

          {/* Contenido Principal */}
          <Section style={contentStyle}>{children}</Section>

          {/* Footer Institucional */}
          <Hr style={hrStyle} />
          <Section style={footerStyle}>
            <Text style={footerTextStyle}>
              Fundación ASISCO UP · Manizales, Caldas, Colombia
            </Text>
            <Text style={footerSubTextStyle}>
              Este correo electrónico fue generado automáticamente por el sistema Asisco Pay.
            </Text>
            <Text style={footerSubTextStyle}>
              <Link href="https://asiscoup.org" style={linkStyle}>
                asiscoup.org
              </Link>{' '}
              · Transformando vidas a través del arte, danza y acompañamiento.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
};

// Estilos corporativos en línea (indispensable para clientes como Gmail/Outlook)
const mainStyle: React.CSSProperties = {
  backgroundColor: '#f6f9fc',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Ubuntu, sans-serif',
  padding: '20px 0',
};

const containerStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '32px',
  borderRadius: '12px',
  maxWidth: '600px',
  border: '1px solid #e6ebf1',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
};

const headerStyle: React.CSSProperties = {
  textAlign: 'center' as const,
  paddingBottom: '20px',
  borderBottom: '2px solid #0d9488', // Color teal distintivo de Asisco
};

const logoTextStyle: React.CSSProperties = {
  fontSize: '26px',
  fontWeight: '800',
  color: '#0f766e',
  margin: '0',
  letterSpacing: '-0.5px',
};

const subHeaderStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#64748b',
  margin: '4px 0 0',
};

const contentStyle: React.CSSProperties = {
  padding: '24px 0',
};

const hrStyle: React.CSSProperties = {
  borderColor: '#e2e8f0',
  margin: '24px 0 16px',
};

const footerStyle: React.CSSProperties = {
  textAlign: 'center' as const,
};

const footerTextStyle: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: '600',
  color: '#475569',
  margin: '0 0 4px',
};

const footerSubTextStyle: React.CSSProperties = {
  fontSize: '11px',
  color: '#94a3b8',
  margin: '4px 0',
  lineHeight: '1.4',
};

const linkStyle: React.CSSProperties = {
  color: '#0d9488',
  textDecoration: 'none',
  fontWeight: '600',
};
