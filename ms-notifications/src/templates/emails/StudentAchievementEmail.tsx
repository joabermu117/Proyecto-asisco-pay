// src/templates/emails/StudentAchievementEmail.tsx
import * as React from 'react';
import { Text, Heading, Section } from '@react-email/components';
import { EmailLayout } from './components/EmailLayout.js';
import type { AchievementStatusType } from '../../dtos/pedagogical-event.dto.js';

export interface StudentAchievementEmailProps {
  acudienteNombre?: string;
  estudianteNombre?: string;
  tituloLogro?: string;
  descripcionLogro?: string;
  areaPedagogica?: string;
  fecha?: string;
  nota?: number;
  estado?: AchievementStatusType;
  mensajeTallerista?: string;
}

function resolveStatusBadge(estado?: AchievementStatusType) {
  switch (estado) {
    case 'completado':
      return {
        medal: '🏅',
        label: '¡Logro Completado!',
        bg: '#fefce8',
        border: '#fde047',
        text: '#854d0e',
      };
    case 'en_progreso':
      return {
        medal: '⏳',
        label: 'Avance en Progreso',
        bg: '#eff6ff',
        border: '#bfdbfe',
        text: '#1e40af',
      };
    case 'sugerido':
    default:
      return {
        medal: '⭐',
        label: 'Objetivo Sugerido',
        bg: '#f0fdf4',
        border: '#bbf7d0',
        text: '#166534',
      };
  }
}

function resolveAreaIcon(area = ''): string {
  const lower = area.toLowerCase();
  if (lower.includes('comunicac') || lower.includes('lenguaje')) return '💬';
  if (lower.includes('autonom') || lower.includes('independencia')) return '👟';
  if (lower.includes('social') || lower.includes('conducta') || lower.includes('emoci')) return '🤝';
  if (lower.includes('motri') || lower.includes('fisic') || lower.includes('danza')) return '🤸';
  if (lower.includes('cognit') || lower.includes('atenci')) return '🧠';
  if (lower.includes('arte') || lower.includes('music')) return '🎨';
  return '🌱';
}

export const StudentAchievementEmail: React.FC<StudentAchievementEmailProps> = ({
  acudienteNombre = 'Familia',
  estudianteNombre = 'Estudiante',
  tituloLogro = 'Nuevo avance pedagógico',
  descripcionLogro,
  areaPedagogica = 'Desarrollo Integral',
  fecha = new Date().toISOString().split('T')[0],
  nota,
  estado = 'completado',
  mensajeTallerista,
}) => {
  const statusInfo = resolveStatusBadge(estado);
  const areaIcon = resolveAreaIcon(areaPedagogica);

  return (
    <EmailLayout
      previewText={`${statusInfo.medal} ¡Felicitaciones! Nuevo avance de ${estudianteNombre}: ${tituloLogro}`}
    >
      <Section style={{ textAlign: 'center' as const, marginBottom: '12px' }}>
        <Text style={{ fontSize: '44px', margin: '0' }}>{statusInfo.medal}</Text>
      </Section>

      <Heading style={headingStyle}>
        ¡Celebramos los avances de {estudianteNombre}!
      </Heading>

      <Text style={paragraphStyle}>
        Hola <strong>{acudienteNombre}</strong>,
      </Text>

      <Text style={paragraphStyle}>
        Queremos compartir contigo una gran alegría. Hoy registramos un nuevo hito dentro del
        proceso formativo de <strong>{estudianteNombre}</strong> en la Fundación ASISCO UP:
      </Text>

      <Section
        style={{
          backgroundColor: statusInfo.bg,
          border: `2px solid ${statusInfo.border}`,
          borderRadius: '12px',
          padding: '20px',
          margin: '20px 0',
        }}
      >
        <Text
          style={{
            fontSize: '12px',
            fontWeight: '700',
            textTransform: 'uppercase' as const,
            color: statusInfo.text,
            margin: '0 0 6px',
          }}
        >
          {statusInfo.medal} {statusInfo.label}
        </Text>

        <Heading
          as="h3"
          style={{
            fontSize: '19px',
            color: '#0f172a',
            margin: '0 0 8px',
            fontWeight: '800',
          }}
        >
          {tituloLogro}
        </Heading>

        {descripcionLogro && (
          <Text style={{ fontSize: '14px', color: '#334155', margin: '0 0 12px' }}>
            {descripcionLogro}
          </Text>
        )}

        <Text style={{ fontSize: '13px', color: '#475569', margin: '4px 0' }}>
          {areaIcon} <strong>Área Pedagógica:</strong> {areaPedagogica}
        </Text>

        {nota !== undefined && (
          <Text style={{ fontSize: '13px', color: '#475569', margin: '4px 0' }}>
            📊 <strong>Valoración alcanzada:</strong> {Number(nota).toFixed(1)} / 3.0
          </Text>
        )}

        {fecha && (
          <Text style={{ fontSize: '13px', color: '#475569', margin: '4px 0' }}>
            📅 <strong>Fecha de registro:</strong> {fecha}
          </Text>
        )}
      </Section>

      {mensajeTallerista && (
        <Section style={quoteBoxStyle}>
          <Text style={quoteTitleStyle}>💬 Observación del Tallerista:</Text>
          <Text style={quoteTextStyle}>"{mensajeTallerista}"</Text>
        </Section>
      )}

      <Text style={paragraphStyle}>
        Cada pequeño paso es el resultado del amor, la constancia en casa y el trabajo en equipo.
        ¡Sigamos avanzando juntos!
      </Text>
    </EmailLayout>
  );
};

const headingStyle: React.CSSProperties = {
  fontSize: '21px',
  color: '#0f766e',
  fontWeight: '700',
  textAlign: 'center' as const,
  marginBottom: '16px',
};

const paragraphStyle: React.CSSProperties = {
  fontSize: '15px',
  color: '#334155',
  lineHeight: '1.6',
  marginBottom: '12px',
};

const quoteBoxStyle: React.CSSProperties = {
  backgroundColor: '#f0fdfa',
  borderLeft: '4px solid #0d9488',
  padding: '14px 16px',
  borderRadius: '6px',
  margin: '16px 0',
};

const quoteTitleStyle: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: '700',
  color: '#0f766e',
  margin: '0 0 4px',
};

const quoteTextStyle: React.CSSProperties = {
  fontSize: '14px',
  fontStyle: 'italic',
  color: '#1e293b',
  margin: '0',
  lineHeight: '1.5',
};
