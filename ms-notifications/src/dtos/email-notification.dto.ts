// src/dtos/email-notification.dto.ts

export type EmailTemplateType =
  | 'DONATION_THANK_YOU'
  | 'PAYMENT_RECEIPT'
  | 'TAX_CERTIFICATE'
  | 'IMPACT_REPORT'
  | 'CUSTOM';

export interface EmailAttachment {
  filename: string;
  url?: string;
  content?: string; // Base64 si se envía directamente
  contentType?: string;
}

export interface SendEmailNotificationDTO {
  to: string | string[];
  subject: string;
  template: EmailTemplateType;
  recipientName?: string;
  context?: Record<string, any>;
  attachments?: EmailAttachment[];
  messageId?: string; // ID en ContributorMessage de ms-donations para callback
  callbackUrl?: string; // URL a notificar al finalizar el envío
}

export function validateEmailPayload(body: any): SendEmailNotificationDTO {
  if (!body || typeof body !== 'object') {
    throw new Error('Cuerpo de la petición inválido: se esperaba un objeto JSON');
  }
  if (!body.to) {
    throw new Error('El campo destinatario "to" es obligatorio (correo o lista de correos)');
  }
  if (!body.subject || typeof body.subject !== 'string') {
    throw new Error('El campo "subject" es obligatorio');
  }
  if (!body.template || typeof body.template !== 'string') {
    throw new Error('El campo "template" es obligatorio (DONATION_THANK_YOU, PAYMENT_RECEIPT, etc.)');
  }

  return {
    to: body.to,
    subject: body.subject.trim(),
    template: body.template as EmailTemplateType,
    recipientName: body.recipientName?.trim(),
    context: body.context || {},
    attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
    messageId: body.messageId ? String(body.messageId) : undefined,
    callbackUrl: body.callbackUrl ? String(body.callbackUrl) : undefined,
  };
}
