// src/templates/index.ts
import * as React from 'react';
import { render } from '@react-email/render';
import type { EmailTemplateType } from '../dtos/email-notification.dto.js';
import { DonationThankYouEmail } from './emails/DonationThankYouEmail.js';
import { PaymentReceiptEmail } from './emails/PaymentReceiptEmail.js';
import { TaxCertificateEmail } from './emails/TaxCertificateEmail.js';
import { ImpactReportEmail } from './emails/ImpactReportEmail.js';
import { PedagogicalAssessmentEmail } from './emails/PedagogicalAssessmentEmail.js';
import { StudentAchievementEmail } from './emails/StudentAchievementEmail.js';
import { SupportAlertEmail } from './emails/SupportAlertEmail.js';
import { SponsorshipReminderEmail } from './emails/SponsorshipReminderEmail.js';

export async function renderEmailTemplate(
  template: EmailTemplateType,
  context: Record<string, any> = {}
): Promise<string> {
  let element: React.ReactElement;

  switch (template) {
    case 'DONATION_THANK_YOU':
      element = React.createElement(DonationThankYouEmail, {
        donorName: context.donorName,
        amount: context.amount,
        reference: context.reference,
        initiativeTitle: context.initiativeTitle,
        portalUrl: context.portalUrl,
      });
      break;

    case 'PAYMENT_RECEIPT':
      element = React.createElement(PaymentReceiptEmail, {
        donorName: context.donorName,
        receiptNumber: context.receiptNumber,
        amount: context.amount,
        paymentMethod: context.paymentMethod,
        issueDate: context.issueDate,
        downloadUrl: context.downloadUrl,
      });
      break;

    case 'TAX_CERTIFICATE':
      element = React.createElement(TaxCertificateEmail, {
        donorName: context.donorName,
        certificateNumber: context.certificateNumber,
        amount: context.amount,
        signerName: context.signerName,
        signerRole: context.signerRole,
        downloadUrl: context.downloadUrl,
      });
      break;

    case 'IMPACT_REPORT':
      element = React.createElement(ImpactReportEmail, {
        donorName: context.donorName,
        reportTitle: context.reportTitle,
        summary: context.summary,
        initiativeTitle: context.initiativeTitle,
        coverImageUrl: context.coverImageUrl,
        reportUrl: context.reportUrl,
      });
      break;

    case 'SPONSORSHIP_REMINDER':
      element = React.createElement(SponsorshipReminderEmail, {
        donorName: context.donorName,
        amount: context.amount,
        frequency: context.frequency,
        billingDay: context.billingDay,
        portalUrl: context.portalUrl,
        manageUrl: context.manageUrl,
      });
      break;

    case 'PEDAGOGICAL_ASSESSMENT':
      element = React.createElement(PedagogicalAssessmentEmail, {
        acudienteNombre: context.acudienteNombre || context.donorName,
        estudianteNombre: context.estudianteNombre,
        estudianteEdad: context.estudianteEdad,
        estudianteDiagnostico: context.estudianteDiagnostico,
        nivelApoyo: context.nivelApoyo,
        tituloNivel: context.tituloNivel,
        promedioGlobal: context.promedioGlobal,
        porcentajeGlobal: context.porcentajeGlobal,
        recomendacionesProfesionales: context.recomendacionesProfesionales,
        pautasRecomendadas: context.pautasRecomendadas,
        banderasRojas: context.banderasRojas,
      });
      break;

    case 'STUDENT_ACHIEVEMENT':
      element = React.createElement(StudentAchievementEmail, {
        acudienteNombre: context.acudienteNombre || context.donorName,
        estudianteNombre: context.estudianteNombre,
        tituloLogro: context.tituloLogro,
        descripcionLogro: context.descripcionLogro,
        areaPedagogica: context.areaPedagogica,
        fecha: context.fecha,
        nota: context.nota,
        estado: context.estado,
        mensajeTallerista: context.mensajeTallerista,
      });
      break;

    case 'SUPPORT_ALERT':
      element = React.createElement(SupportAlertEmail, {
        tipoAlerta: context.tipoAlerta,
        estudianteNombre: context.estudianteNombre,
        estudianteEdad: context.estudianteEdad,
        estudianteDiagnostico: context.estudianteDiagnostico,
        acudienteNombre: context.acudienteNombre,
        acudienteCorreo: context.acudienteCorreo,
        acudienteTelefono: context.acudienteTelefono,
        nivelApoyo: context.nivelApoyo,
        banderasRojas: context.banderasRojas,
        temaConsulta: context.temaConsulta,
        mensaje: context.mensaje,
        respuestaTallerista: context.respuestaTallerista,
        nombreTallerista: context.nombreTallerista,
      });
      break;

    case 'CUSTOM':
    default:
      element = React.createElement(
        'div',
        {
          style: {
            fontFamily: 'sans-serif',
            padding: '24px',
            color: '#334155',
          },
        },
        React.createElement(
          'h2',
          { style: { color: '#0f766e' } },
          context.title || 'Notificación ASISCO UP'
        ),
        React.createElement('p', null, context.body || context.message || '')
      );
      break;
  }

  return await render(element);
}
