// src/services/email.service.ts
import { Resend } from 'resend';
import { ENV } from '../config/env.config.js';
import type { SendEmailNotificationDTO } from '../dtos/email-notification.dto.js';
import { renderEmailTemplate } from '../templates/index.js';

export class EmailService {
  private resend: Resend | null = null;

  constructor() {
    if (ENV.RESEND_API_KEY && ENV.RESEND_API_KEY !== 're_test_mock_key') {
      this.resend = new Resend(ENV.RESEND_API_KEY);
      console.log('[EmailService] Resend SDK initialized.');
    } else {
      console.log(
        '[EmailService] No live RESEND_API_KEY provided. Email delivery will run in DEVELOPMENT MOCK mode (console output).'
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

      const recipients = Array.isArray(dto.to) ? dto.to : [dto.to];

      let providerId = `mock_mail_${Date.now()}`;

      if (this.resend) {
        const response = await this.resend.emails.send({
          from: ENV.EMAIL_FROM,
          to: recipients,
          subject: dto.subject,
          html,
          ...(dto.replyTo ? { replyTo: dto.replyTo } : {}),
          attachments: dto.attachments?.map((att) => ({
            filename: att.filename,
            path: att.url,
            content: att.content,
          })),
        });

        if (response.error) {
          throw new Error(`Resend API Error: ${response.error.message}`);
        }
        providerId = response.data?.id || providerId;
        console.log(`[EmailService] Email sent via Resend to ${recipients.join(', ')} (ID: ${providerId})`);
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
      console.warn(`[EmailService] Could not update message status in ms-donations:`, callbackErr);
    }
  }
}

export const emailService = new EmailService();
