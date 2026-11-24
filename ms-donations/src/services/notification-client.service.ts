// src/services/notification-client.service.ts

export interface NotificationResponse {
  success: boolean;
  taskId?: string | undefined;
  message?: string | undefined;
}

export class NotificationClientService {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor() {
    this.baseUrl = (
      process.env['MS_NOTIFICATIONS_URL'] || 'http://localhost:3001'
    ).replace(/\/+$/, '');
    this.apiKey =
      process.env['NOTIFICATION_API_KEY'] || 'asisco_secret_notification_key_2026';
  }

  /**
   * Envia una petición asíncrona a ms-notifications
   */
  private async postNotification(
    endpoint: string,
    payload: Record<string, any>
  ): Promise<NotificationResponse> {
    const targetUrl = `${this.baseUrl}${endpoint}`;
    try {
      const response = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as NotificationResponse;
      if (!response.ok) {
        console.warn(`[NotificationClient] Warning: ${response.status} from ${targetUrl}:`, data);
        return { success: false, message: data.message };
      }
      return data;
    } catch (err: any) {
      console.warn(`[NotificationClient] Error invoking ${targetUrl}:`, err.message || err);
      return { success: false, message: err.message || String(err) };
    }
  }

  /**
   * Dispara el correo de agradecimiento al donante tras confirmación de pago
   */
  public async sendDonationThankYou(params: {
    to: string;
    donorName: string;
    amount: number;
    reference: string;
    initiativeTitle?: string | undefined;
    portalUrl?: string | undefined;
    messageId?: string | undefined;
  }): Promise<NotificationResponse> {
    return this.postNotification('/api/v1/notify/email', {
      to: params.to,
      subject: `¡Gracias por tu apoyo a la Fundación ASISCO UP! (${params.reference})`,
      template: 'DONATION_THANK_YOU',
      recipientName: params.donorName,
      messageId: params.messageId,
      context: {
        donorName: params.donorName,
        amount: params.amount,
        reference: params.reference,
        initiativeTitle: params.initiativeTitle || 'Iniciativa ASISCO UP',
        portalUrl: params.portalUrl || 'http://localhost:5173/mi-cuenta',
      },
    });
  }

  /**
   * Dispara el correo con el comprobante de pago oficial (PDF)
   */
  public async sendPaymentReceipt(params: {
    to: string;
    donorName: string;
    receiptNumber: string;
    amount: number;
    paymentMethod: string;
    issueDate?: string | undefined;
    downloadUrl?: string | undefined;
    messageId?: string | undefined;
  }): Promise<NotificationResponse> {
    return this.postNotification('/api/v1/notify/email', {
      to: params.to,
      subject: `Comprobante de Pago ${params.receiptNumber} - Fundación ASISCO UP`,
      template: 'PAYMENT_RECEIPT',
      recipientName: params.donorName,
      messageId: params.messageId,
      context: {
        donorName: params.donorName,
        receiptNumber: params.receiptNumber,
        amount: params.amount,
        paymentMethod: params.paymentMethod,
        issueDate: params.issueDate || new Date().toLocaleDateString('es-CO'),
        downloadUrl: params.downloadUrl || 'http://localhost:5173/mi-cuenta?tab=certificados',
      },
    });
  }

  /**
   * Dispara el correo con el Certificado Tributario firmado por el Revisor Fiscal
   */
  public async sendTaxCertificate(params: {
    to: string;
    donorName: string;
    certificateNumber: string;
    amount: number;
    signerName: string;
    signerRole: string;
    downloadUrl?: string | undefined;
    messageId?: string | undefined;
  }): Promise<NotificationResponse> {
    return this.postNotification('/api/v1/notify/email', {
      to: params.to,
      subject: `Certificado Tributario de Donación ${params.certificateNumber} (Firmado) - ASISCO UP`,
      template: 'TAX_CERTIFICATE',
      recipientName: params.donorName,
      messageId: params.messageId,
      context: {
        donorName: params.donorName,
        certificateNumber: params.certificateNumber,
        amount: params.amount,
        signerName: params.signerName,
        signerRole: params.signerRole,
        downloadUrl: params.downloadUrl || 'http://localhost:5173/mi-cuenta?tab=certificados',
      },
    });
  }

  /**
   * Dispara el reporte de impacto a uno o varios donantes
   */
  public async sendImpactReport(params: {
    to: string | string[];
    donorName?: string | undefined;
    reportTitle: string;
    summary: string;
    initiativeTitle?: string | undefined;
    coverImageUrl?: string | undefined;
    reportUrl?: string | undefined;
  }): Promise<NotificationResponse> {
    return this.postNotification('/api/v1/notify/email', {
      to: params.to,
      subject: `Informe de Impacto: ${params.reportTitle} - ASISCO UP`,
      template: 'IMPACT_REPORT',
      recipientName: params.donorName,
      context: {
        donorName: params.donorName,
        reportTitle: params.reportTitle,
        summary: params.summary,
        initiativeTitle: params.initiativeTitle,
        coverImageUrl: params.coverImageUrl,
        reportUrl: params.reportUrl || 'http://localhost:5173/impacto',
      },
    });
  }

  /**
   * Dispara el correo de recordatorio de donación periódica (Plan Padrino)
   */
  public async sendPaymentReminder(params: {
    to: string;
    donorName: string;
    amount: number;
    frequency?: string | undefined;
    billingDay?: number | undefined;
    portalUrl?: string | undefined;
    manageUrl?: string | undefined;
    messageId?: string | undefined;
  }): Promise<NotificationResponse> {
    const freqLabel = params.frequency === 'ANUAL' ? 'Anual' : 'Mensual';
    const frontendBaseUrl = (
      process.env['FRONTEND_URL'] || 'http://localhost:5173'
    ).replace(/\/+$/, '');
    const portalUrl =
      params.portalUrl ||
      `${frontendBaseUrl}/donar?tipo=padrino&amount=${params.amount}&frecuencia=${
        params.frequency === 'ANUAL' ? 'annual' : 'monthly'
      }`;
    const manageUrl = params.manageUrl || `${frontendBaseUrl}/mi-cuenta?tab=padrino`;

    return this.postNotification('/api/v1/notify/email', {
      to: params.to,
      subject: `Recordatorio de tu aporte a la Fundación ASISCO UP (${freqLabel})`,
      template: 'SPONSORSHIP_REMINDER',
      recipientName: params.donorName,
      messageId: params.messageId,
      context: {
        title: `¡Se aproxima tu aporte como Padrino ASISCO! (${freqLabel})`,
        body: `Hola ${params.donorName}, te recordamos que se acerca la fecha de tu aporte solidario de $${params.amount.toLocaleString('es-CO')} (${freqLabel}) para la Fundación ASISCO UP. No realizamos cobros automáticos; puedes donar de forma segura aquí: ${portalUrl}`,
        donorName: params.donorName,
        amount: params.amount,
        frequency: freqLabel,
        billingDay: params.billingDay,
        portalUrl,
        manageUrl,
      },
    });
  }

  /**
   * Dispara una notificación push a la app pedagógica de padres de familia
   */
  public async sendPushPedagogical(params: {
    tokens: string | string[];
    title: string;
    body: string;
    category?: 'REMINDER' | 'ACTIVITY' | 'ALERT' | 'ANNOUNCEMENT' | undefined;
    data?: Record<string, string> | undefined;
  }): Promise<NotificationResponse> {
    return this.postNotification('/api/v1/notificaciones/eventos', params);
  }
}

export const notificationClient = new NotificationClientService();
