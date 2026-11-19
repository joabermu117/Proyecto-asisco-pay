// src/templates/emails/SupportAlertEmail.tsx
import * as React from 'react';
import { Text, Heading, Section, Button } from '@react-email/components';
import { EmailLayout } from './components/EmailLayout.js';
import type { RedFlagItem } from '../../dtos/pedagogical-event.dto.js';

export interface SupportAlertEmailProps {
  tipoAlerta?: 'BANDERA_ROJA' | 'SOLICITUD_CONTACTO' | 'RESPUESTA_TALLERISTA';
  estudianteNombre?: string;
  estudianteEdad?: number;
  estudianteDiagnostico?: string;
  acudienteNombre?: string;
  acudienteCorreo?: string;
  acudienteTelefono?: string;
  nivelApoyo?: string;
  banderasRojas?: RedFlagItem[];
  temaConsulta?: string;
  mensaje?: string;
  respuestaTallerista?: string;
  nombreTallerista?: string;
}

export const SupportAlertEmail: React.FC<SupportAlertEmailProps> = ({
  tipoAlerta = 'BANDERA_ROJA',
  estudianteNombre = 'Estudiante',
  estudianteEdad,
  estudianteDiagnostico,
  acudienteNombre = 'Acudiente',
  acudienteCorreo = '',
  acudienteTelefono = '',
  nivelApoyo,
  banderasRojas = [],
  temaConsulta = 'Orientación Pedagógica',
  mensaje,
  respuestaTallerista,
  nombreTallerista = 'Equipo Pedagógico ASISCO UP',
}) => {
  if (tipoAlerta === 'RESPUESTA_TALLERISTA') {
    return (
      <EmailLayout
        previewText={`Respuesta de orientación pedagógica sobre ${temaConsulta} - ASISCO UP`}
      >
        <Heading style={headingTealStyle}>
          Orientación del Equipo Pedagógico
        </Heading>

        <Text style={paragraphStyle}>
          Hola <strong>{acudienteNombre}</strong>,
        </Text>

        <Text style={paragraphStyle}>
          En atención a tu consulta sobre <strong>"{temaConsulta}"</strong> respecto al
          proceso de <strong>{estudianteNombre}</strong>, nuestro equipo te comparte la
          siguiente orientación:
        </Text>

        <Section style={responseCardStyle}>
          <Text style={responseTitleStyle}>
            💬 Respuesta de {nombreTallerista}:
          </Text>
          <Text style={responseBodyStyle}>
            {respuestaTallerista || mensaje || 'Nos pondremos en contacto contigo pronto.'}
          </Text>
        </Section>

        <Text style={paragraphStyle}>
          Si deseas profundizar o agendar un espacio presencial en la fundación, puedes
          responder directamente a este correo.
        </Text>
      </EmailLayout>
    );
  }

  const isRedFlag = tipoAlerta === 'BANDERA_ROJA';
  const replySubject = encodeURIComponent(
    `Acompañamiento ASISCO UP - ${estudianteNombre} (${temaConsulta})`
  );
  const mailtoHref = acudienteCorreo
    ? `mailto:${acudienteCorreo}?subject=${replySubject}`
    : 'mailto:orientacion@asiscoup.com';

  return (
    <EmailLayout
      previewText={
        isRedFlag
          ? `🚨 Alerta Pedagógica (Nivel Significativo / Bandera Roja): ${estudianteNombre}`
          : `📩 Nueva Solicitud de Orientación Familiar: ${acudienteNombre}`
      }
    >
      <Heading style={isRedFlag ? headingAlertStyle : headingTealStyle}>
        {isRedFlag
          ? '🚨 Alerta de Acompañamiento Prioritario (Banderas Rojas)'
          : '📩 Nueva Solicitud de Orientación Familiar'}
      </Heading>

      <Text style={paragraphStyle}>
        Se ha registrado un evento que requiere atención por parte del equipo de coordinación y
        talleristas de la <strong>Fundación ASISCO UP</strong>:
      </Text>

      {/* Datos del Estudiante y Acudiente */}
      <Section style={contactBoxStyle}>
        <Text style={boxHeaderStyle}>👤 Datos de la Familia y Estudiante</Text>
        <Text style={itemStyle}>
          • <strong>Estudiante:</strong> {estudianteNombre}
          {estudianteEdad ? ` (${estudianteEdad} años)` : ''}
          {estudianteDiagnostico ? ` · ${estudianteDiagnostico}` : ''}
        </Text>
        <Text style={itemStyle}>
          • <strong>Acudiente:</strong> {acudienteNombre}
        </Text>
        {acudienteCorreo && (
          <Text style={itemStyle}>
            • <strong>Correo electrónico:</strong> {acudienteCorreo}
          </Text>
        )}
        {acudienteTelefono && (
          <Text style={itemStyle}>
            • <strong>Teléfono / Contacto:</strong> {acudienteTelefono}
          </Text>
        )}
        {nivelApoyo && (
          <Text style={itemStyle}>
            • <strong>Nivel de Apoyo Obtenido:</strong> {nivelApoyo.toUpperCase()}
          </Text>
        )}
      </Section>

      {/* Detalle de Banderas Rojas o Consulta */}
      {isRedFlag && banderasRojas.length > 0 && (
        <Section style={redFlagsContainerStyle}>
          <Text style={redFlagHeaderStyle}>
            ⚠️ Banderas Rojas / Alertas Especiales Activadas:
          </Text>
          {banderasRojas.map((flag, idx) => (
            <Text key={idx} style={redFlagLineStyle}>
              • <strong>{flag.nombreArea ? `[${flag.nombreArea}] ` : ''}</strong>
              {flag.enunciado}
            </Text>
          ))}
        </Section>
      )}

      {!isRedFlag && (
        <Section style={queryContainerStyle}>
          <Text style={boxHeaderStyle}>📌 Tema de Consulta: {temaConsulta}</Text>
          <Text style={paragraphStyle}>
            "{mensaje || 'El acudiente solicita orientación por parte del equipo de la fundación.'}"
          </Text>
        </Section>
      )}

      {/* Botón de acción rápida con 1 clic */}
      {acudienteCorreo && (
        <Section style={{ textAlign: 'center' as const, margin: '26px 0' }}>
          <Button style={actionButtonStyle} href={mailtoHref}>
            Responder a {acudienteNombre} con un clic
          </Button>
        </Section>
      )}
    </EmailLayout>
  );
};

const headingAlertStyle: React.CSSProperties = {
  fontSize: '20px',
  color: '#be123c',
  fontWeight: '800',
  marginBottom: '14px',
};

const headingTealStyle: React.CSSProperties = {
  fontSize: '20px',
  color: '#0f766e',
  fontWeight: '800',
  marginBottom: '14px',
};

const paragraphStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#334155',
  lineHeight: '1.6',
  marginBottom: '12px',
};

const contactBoxStyle: React.CSSProperties = {
  backgroundColor: '#f8fafc',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  padding: '16px',
  margin: '16px 0',
};

const boxHeaderStyle: React.CSSProperties = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#0f172a',
  margin: '0 0 8px',
};

const itemStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#334155',
  margin: '4px 0',
};

const redFlagsContainerStyle: React.CSSProperties = {
  backgroundColor: '#fff1f2',
  border: '1px solid #fecdd3',
  borderLeft: '4px solid #e11d48',
  borderRadius: '8px',
  padding: '16px',
  margin: '16px 0',
};

const redFlagHeaderStyle: React.CSSProperties = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#9f1239',
  margin: '0 0 8px',
};

const redFlagLineStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#881337',
  margin: '4px 0',
};

const queryContainerStyle: React.CSSProperties = {
  backgroundColor: '#f0fdfa',
  border: '1px solid #99f6e4',
  borderRadius: '8px',
  padding: '16px',
  margin: '16px 0',
};

const responseCardStyle: React.CSSProperties = {
  backgroundColor: '#f0fdfa',
  borderLeft: '4px solid #0d9488',
  padding: '16px',
  borderRadius: '6px',
  margin: '16px 0',
};

const responseTitleStyle: React.CSSProperties = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#0f766e',
  margin: '0 0 6px',
};

const responseBodyStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#1e293b',
  lineHeight: '1.6',
  margin: '0',
};

const actionButtonStyle: React.CSSProperties = {
  backgroundColor: '#0d9488',
  color: '#ffffff',
  padding: '12px 24px',
  borderRadius: '8px',
  fontWeight: '700',
  fontSize: '14px',
  textDecoration: 'none',
  display: 'inline-block',
};
