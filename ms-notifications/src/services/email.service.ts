// src/services/email.service.ts
import nodemailer, { type Transporter } from 'nodemailer';
import type { Attachment } from 'nodemailer/lib/mailer/index.js';
import { ENV } from '../config/env.config.js';
import type { SendEmailNotificationDTO } from '../dtos/email-notification.dto.js';
import { renderEmailTemplate } from '../templates/index.js';

export class EmailService {
  private transporter: Transporter | null = null;

  constructor() {
    const hasValidCredentials = Boolean(
      ENV.SMTP_USER &&
        ENV.SMTP_PASS &&
        ENV.SMTP_PASS !== 'mock_smtp_password'
    );

    if (hasValidCredentials) {
      this.transporter = nodemailer.createTransport({
        host: ENV.SMTP_HOST,
        port: ENV.SMTP_PORT,
        secure: ENV.SMTP_SECURE,
        auth: {
          user: ENV.SMTP_USER,
          pass: ENV.SMTP_PASS,
        },
      });
      console.log(
        `[EmailService] Nodemailer SMTP initialized (${ENV.SMTP_HOST}:${ENV.SMTP_PORT}, user: ${ENV.SMTP_USER}).`
      );
    } else {
      console.log(
        '[EmailService] No live SMTP_USER/SMTP_PASS provided. Email delivery will run in DEVELOPMENT MOCK mode (console output).'
      );
    }
  }

  public async sendEmail(dto: SendEmailNotificationDTO): Promise<{
    success: boolean;
    providerMessageId?: string;
    error?: string;
  }> {
    try {
      const html = await renderEmailTemplate(dto.template, {
        donorName: dto.recipientName,
        ...dto.context,
      });

      const recipients = (Array.isArray(dto.to) ? dto.to : [dto.to])
        .map((email) => email.trim())
        .filter(Boolean);

      let providerId = `mock_mail_${Date.now()}`;

      if (this.transporter) {
        const attachments: Attachment[] | undefined = dto.attachments
          ?.filter((att) => Boolean(att.url || att.content))
          .map((att) => ({
            filename: att.filename,
            ...(att.url ? { path: att.url } : {}),
            ...(att.content ? { content: att.content, encoding: 'base64' } : {}),
            ...(att.contentType ? { contentType: att.contentType } : {}),
          }));

        const info = await this.transporter.sendMail({
          from: ENV.EMAIL_FROM,
          to: recipients,
          subject: dto.subject,
          html,
          ...(dto.replyTo ? { replyTo: dto.replyTo } : {}),
          ...(attachments && attachments.length > 0 ? { attachments } : {}),
        });

        providerId = info.messageId || providerId;
        console.log(
          `[EmailService] Email sent via Nodemailer SMTP to ${recipients.join(', ')} (ID: ${providerId})`
        );
      } else {
        console.log(
          `[EmailService MOCK] 📧 Email to: ${recipients.join(', ')} | Asunto: "${dto.subject}" | Template: ${dto.template} (ID: ${providerId})`
        );
      }

      // Si existe messageId, notificar a ms-donations para actualizar ContributorMessage a ENVIADO
      if (dto.messageId) {
        await this.notifyMsDonationsStatus(dto.messageId, 'ENVIADO');
      }

      return { success: true, providerMessageId: providerId };
    } catch (err: any) {
      console.error('[EmailService ERROR]', err);

      // Si existe messageId, notificar a ms-donations para actualizar ContributorMessage a FALLIDO
      if (dto.messageId) {
        await this.notifyMsDonationsStatus(dto.messageId, 'FALLIDO');
      }

      return { success: false, error: err?.message || String(err) };
    }
  }

  /**
   * Notifica a ms-donations para sincronizar el estado de ContributorMessage
   */
  private async notifyMsDonationsStatus(
    messageId: string,
    estado: 'ENVIADO' | 'FALLIDO'
  ): Promise<void> {
    try {
      const targetUrl = `${ENV.MS_DONATIONS_URL}/api/messages/${messageId}/status`;
      await fetch(targetUrl, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': ENV.NOTIFICATION_API_KEY,
        },
        body: JSON.stringify({
          estado_envio: estado,
          fecha_envio: estado === 'ENVIADO' ? new Date().toISOString() : null,
        }),
      });
    } catch (callbackErr) {
      // Ignorar fallo de callback para no interrumpir el flujo del correo
      console.warn(
        `[EmailService] Could not update message status in ms-donations:`,
        callbackErr
      );
    }
  }
}

export const emailService = new EmailService();
