// src/templates/emails/PedagogicalAssessmentEmail.tsx
import * as React from 'react';
import { Text, Heading, Section, Link, Hr } from '@react-email/components';
import { EmailLayout } from './components/EmailLayout.js';
import type {
  SupportLevelType,
  RedFlagItem,
  RecommendedGuideline,
} from '../../dtos/pedagogical-event.dto.js';

export interface PedagogicalAssessmentEmailProps {
  acudienteNombre?: string;
  estudianteNombre?: string;
  estudianteEdad?: number;
  estudianteDiagnostico?: string;
  nivelApoyo?: SupportLevelType;
  tituloNivel?: string;
  promedioGlobal?: number;
  porcentajeGlobal?: number;
  recomendacionesProfesionales?: string[];
  pautasRecomendadas?: RecommendedGuideline[];
  banderasRojas?: RedFlagItem[];
}

const LEVEL_STYLES: Record<
  SupportLevelType,
  { bg: string; border: string; text: string; badge: string; label: string }
> = {
  basico: {
    bg: '#f0fdf4',
    border: '#bbf7d0',
    text: '#166534',
    badge: '🟢 Nivel de Apoyo Básico',
    label: 'Autonomía funcional con apoyos puntuales',
  },
  moderado: {
    bg: '#fffbeb',
    border: '#fde68a',
    text: '#92400e',
    badge: '🟡 Nivel de Apoyo Moderado',
    label: 'Requiere acompañamiento estructurado y rutinas guiadas',
  },
  significativo: {
    bg: '#fef2f2',
    border: '#fecaca',
    text: '#991b1b',
    badge: '🔴 Nivel de Apoyo Significativo',
    label: 'Requiere acompañamiento continuo y atención interdisciplinaria prioritaria',
  },
};

export const PedagogicalAssessmentEmail: React.FC<PedagogicalAssessmentEmailProps> = ({
  acudienteNombre = 'Apreciado/a Acudiente',
  estudianteNombre = 'Estudiante',
  estudianteEdad,
  estudianteDiagnostico,
  nivelApoyo = 'moderado',
  tituloNivel,
  promedioGlobal,
  porcentajeGlobal,
  recomendacionesProfesionales = [],
  pautasRecomendadas = [],
  banderasRojas = [],
}) => {
  const normalizedLevel: SupportLevelType =
    nivelApoyo === 'basico' || nivelApoyo === 'moderado' || nivelApoyo === 'significativo'
      ? nivelApoyo
      : 'moderado';

  const styleInfo = LEVEL_STYLES[normalizedLevel];
  const displayTitle = tituloNivel || styleInfo.badge;

  return (
    <EmailLayout previewText={`Resultado de Evaluación Pedagógica de ${estudianteNombre} - ASISCO UP`}>
      <Heading style={headingStyle}>
        Resumen de Caracterización y Nivel de Apoyo
      </Heading>

      <Text style={paragraphStyle}>
        Hola <strong>{acudienteNombre}</strong>,
      </Text>

      <Text style={paragraphStyle}>
        Hemos procesado la evaluación pedagógica (Método Consuelo) de{' '}
        <strong>{estudianteNombre}</strong>
        {estudianteEdad ? ` (${estudianteEdad} años)` : ''}
        {estudianteDiagnostico ? ` · ${estudianteDiagnostico}` : ''}. A continuación te
        compartimos el resultado obtenido junto con las pautas diseñadas para fortalecer su
        desarrollo en casa:
      </Text>

      {/* Tarjeta de Nivel de Apoyo */}
      <Section
        style={{
          backgroundColor: styleInfo.bg,
          border: `1px solid ${styleInfo.border}`,
          borderRadius: '10px',
          padding: '18px',
          margin: '20px 0',
        }}
      >
        <Text
          style={{
            fontSize: '17px',
            fontWeight: '800',
            color: styleInfo.text,
            margin: '0 0 6px',
          }}
        >
          {displayTitle}
        </Text>
        <Text
          style={{
            fontSize: '13px',
            color: styleInfo.text,
            margin: '0 0 10px',
          }}
        >
          {styleInfo.label}
        </Text>
        {(promedioGlobal !== undefined || porcentajeGlobal !== undefined) && (
          <Text style={{ fontSize: '13px', color: styleInfo.text, margin: '0' }}>
            {promedioGlobal !== undefined && (
              <span>
                <strong>Promedio Global:</strong> {Number(promedioGlobal).toFixed(2)} / 3.00
              </span>
            )}
            {promedioGlobal !== undefined && porcentajeGlobal !== undefined && ' · '}
            {porcentajeGlobal !== undefined && (
              <span>
                <strong>Porcentaje:</strong> {porcentajeGlobal}%
              </span>
            )}
          </Text>
        )}
      </Section>

      {/* Alertas / Banderas Rojas si existen */}
      {banderasRojas.length > 0 && (
        <Section style={redFlagBoxStyle}>
          <Text style={redFlagTitleStyle}>
            ⚠️ Señales de Atención Prioritaria Detectadas:
          </Text>
          {banderasRojas.map((flag, idx) => (
            <Text key={idx} style={redFlagItemStyle}>
              • <strong>{flag.nombreArea ? `[${flag.nombreArea}] ` : ''}</strong>
              {flag.enunciado}
            </Text>
          ))}
        </Section>
      )}

      {/* Recomendaciones Profesionales */}
      {recomendacionesProfesionales.length > 0 && (
        <Section style={sectionBlockStyle}>
          <Heading as="h3" style={subHeadingStyle}>
            🩺 Recomendaciones Profesionales
          </Heading>
          {recomendacionesProfesionales.map((rec, index) => (
            <Text key={index} style={bulletItemStyle}>
              ✓ {rec}
            </Text>
          ))}
        </Section>
      )}

      {/* Pautas Pedagógicas Recomendadas */}
      {pautasRecomendadas.length > 0 && (
        <Section style={sectionBlockStyle}>
          <Heading as="h3" style={subHeadingStyle}>
            📚 Pautas Pedagógicas Recomendadas para el Hogar
          </Heading>

          {pautasRecomendadas.map((pauta, idx) => (
            <Section key={idx} style={guidelineCardStyle}>
              <Text style={guidelineTitleStyle}>
                {idx + 1}. {pauta.titulo}
              </Text>
              {pauta.descripcionEjercicio && (
                <Text style={guidelineDescStyle}>{pauta.descripcionEjercicio}</Text>
              )}

              {pauta.pasos && pauta.pasos.length > 0 && (
                <Section style={{ marginTop: '8px' }}>
                  <Text style={smallLabelStyle}>Pasos sugeridos:</Text>
                  {pauta.pasos.map((paso, pIdx) => (
                    <Text key={pIdx} style={stepItemStyle}>
                      <strong>Paso {paso.numeroPaso}:</strong> {paso.instruccion}
                      {paso.urlApoyoVisual && (
                        <>
                          {' '}
                          (
                          <Link href={paso.urlApoyoVisual} style={linkStyle}>
                            Ver apoyo visual
                          </Link>
                          )
                        </>
                      )}
                    </Text>
                  ))}
                </Section>
              )}

              {pauta.orientacionPremiacion && (
                <Text style={rewardTextStyle}>
                  🌟 <strong>Refuerzo positivo:</strong> {pauta.orientacionPremiacion}
                </Text>
              )}

              {pauta.recursos && pauta.recursos.length > 0 && (
                <Section style={{ marginTop: '8px' }}>
                  <Text style={smallLabelStyle}>Materiales de apoyo:</Text>
                  {pauta.recursos.map((recurso, rIdx) => (
                    <Text key={rIdx} style={stepItemStyle}>
                      📎 {recurso.nombre}
                      {recurso.urlRecurso && (
                        <>
                          {' — '}
                          <Link href={recurso.urlRecurso} style={linkStyle}>
                            Descargar / Abrir
                          </Link>
                        </>
                      )}
                    </Text>
                  ))}
                </Section>
              )}
            </Section>
          ))}
        </Section>
      )}

      <Hr style={{ borderColor: '#e2e8f0', margin: '20px 0' }} />

      <Text style={footerNoteStyle}>
        Nuestro equipo pedagógico de la Fundación ASISCO UP está a tu entera disposición para
        acompañar cada paso del proceso formativo de {estudianteNombre}.
      </Text>
    </EmailLayout>
  );
};

const headingStyle: React.CSSProperties = {
  fontSize: '21px',
  color: '#0f766e',
  fontWeight: '700',
  marginBottom: '16px',
};

const subHeadingStyle: React.CSSProperties = {
  fontSize: '16px',
  color: '#0f766e',
  fontWeight: '700',
  margin: '16px 0 10px',
};

const paragraphStyle: React.CSSProperties = {
  fontSize: '15px',
  color: '#334155',
  lineHeight: '1.6',
  marginBottom: '12px',
};

const redFlagBoxStyle: React.CSSProperties = {
  backgroundColor: '#fff1f2',
  borderLeft: '4px solid #e11d48',
  padding: '12px 16px',
  borderRadius: '6px',
  margin: '16px 0',
};

const redFlagTitleStyle: React.CSSProperties = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#be123c',
  margin: '0 0 6px',
};

const redFlagItemStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#9f1239',
  margin: '4px 0',
};

const sectionBlockStyle: React.CSSProperties = {
  margin: '18px 0',
};

const bulletItemStyle: React.CSSProperties = {
  fontSize: '14px',
  color: '#334155',
  margin: '6px 0',
  lineHeight: '1.5',
};

const guidelineCardStyle: React.CSSProperties = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '14px 16px',
  marginBottom: '12px',
};

const guidelineTitleStyle: React.CSSProperties = {
  fontSize: '15px',
  fontWeight: '700',
  color: '#1e293b',
  margin: '0 0 6px',
};

const guidelineDescStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#475569',
  margin: '0 0 8px',
  lineHeight: '1.5',
};

const smallLabelStyle: React.CSSProperties = {
  fontSize: '12px',
  fontWeight: '700',
  color: '#64748b',
  textTransform: 'uppercase' as const,
  margin: '4px 0',
};

const stepItemStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#334155',
  margin: '3px 0',
  lineHeight: '1.4',
};

const rewardTextStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#0f766e',
  backgroundColor: '#f0fdfa',
  padding: '8px 10px',
  borderRadius: '6px',
  marginTop: '8px',
};

const linkStyle: React.CSSProperties = {
  color: '#0d9488',
  textDecoration: 'underline',
};

const footerNoteStyle: React.CSSProperties = {
  fontSize: '13px',
  color: '#64748b',
  textAlign: 'center' as const,
};
