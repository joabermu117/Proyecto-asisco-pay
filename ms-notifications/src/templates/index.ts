// src/templates/index.ts
import * as React from 'react';
import { render } from '@react-email/render';
import type { EmailTemplateType } from '../dtos/email-notification.dto.js';
import { DonationThankYouEmail } from './emails/DonationThankYouEmail.js';
import { PaymentReceiptEmail } from './emails/PaymentReceiptEmail.js';
import { TaxCertificateEmail } from './emails/TaxCertificateEmail.js';
import { ImpactReportEmail } from './emails/ImpactReportEmail.js';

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

    case 'CUSTOM':
    default:
      // Fallback a texto HTML directo o plantilla simple
      element = React.createElement(
        'div',
        {
          style: {
            fontFamily: 'sans-serif',
            padding: '24px',
            color: '#334155',
          },
        },
        React.createElement('h2', { style: { color: '#0f766e' } }, context.title || 'Notificación ASISCO UP'),
        React.createElement('p', null, context.body || context.message || '')
      );
      break;
  }

  return await render(element);
}
