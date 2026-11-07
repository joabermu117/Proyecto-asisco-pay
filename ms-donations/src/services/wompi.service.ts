// src/services/wompi.service.ts
import 'dotenv/config';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { WompiCheckoutPayload } from '../dtos/donation.dto.js';
import type { WompiWebhookEvent, WompiWebhookTransaction } from '../dtos/webhook.dto.js';

export interface IWompiConfig {
  publicKey: string;
  privateKey?: string | undefined;
  integritySecret: string;
  eventsSecret: string;
  redirectUrl?: string | undefined;
  apiUrl?: string | undefined;
}

export type WompiReferencePrefix =
  | 'MON'
  | 'MONC'
  | 'ESP'
  | 'PAD'
  | 'PADC'
  | 'PADA'
  | 'PADAC'
  | 'DON';

export interface IWompiService {
  generateReference(prefix?: WompiReferencePrefix): string;
  parseReferenceMetadata?(reference: string): {
    tipo: 'MONETARIA' | 'RECURRENTE_PADRINO';
    frecuencia?: 'MENSUAL' | 'ANUAL' | undefined;
    requiereCertificado: boolean;
  };
  calculateAmountInCents(amountCOP: number): number;
  calculateIntegritySignature(
    reference: string,
    amountInCents: number,
    currency?: string,
    expirationTime?: string
  ): string;
  buildCheckoutPayload(
    reference: string,
    amountCOP: number,
    redirectUrl?: string,
    expirationTime?: string
  ): WompiCheckoutPayload;
  verifyWebhookSignature(event: WompiWebhookEvent): boolean;
  fetchTransactionById?(transactionId: string): Promise<WompiWebhookTransaction | null>;
  fetchTransactionsByReference?(reference: string): Promise<WompiWebhookTransaction[]>;
}

export class WompiService implements IWompiService {
  private readonly config: IWompiConfig;

  constructor(config?: Partial<IWompiConfig>) {
    const publicKey =
      config?.publicKey ??
      process.env['WOMPI_PUBLIC_KEY'] ??
      'pub_test_dba12EHYDZAl5syTFpfN7lVhrKgytQCw';
    const defaultApiUrl = publicKey.startsWith('pub_prod_')
      ? 'https://production.wompi.co/v1'
      : 'https://sandbox.wompi.co/v1';

    this.config = {
      publicKey,
      privateKey:
        config?.privateKey ??
        process.env['WOMPI_PRIVATE_KEY'] ??
        'prv_test_mp63x6LSmFfJaciznCvp88E3MssNMVpd',
      integritySecret:
        config?.integritySecret ??
        process.env['WOMPI_INTEGRITY_SECRET'] ??
        'test_integrity_aYtxHONevsAiPa7XmSlnOzSOYvPj9rdu',
      eventsSecret:
        config?.eventsSecret ??
        process.env['WOMPI_EVENTS_SECRET'] ??
        'test_events_Efudpb5s3b8KHLG1JMvp3mdNkDTRnm8T',
      redirectUrl:
        config?.redirectUrl ??
        process.env['WOMPI_REDIRECT_URL'] ??
        'http://localhost:5173/donar/gracias',
      apiUrl: (config?.apiUrl ?? process.env['WOMPI_API_URL'] ?? defaultApiUrl).replace(/\/+$/, ''),
    };
  }

  /**
   * Resolves the active Wompi REST API base URL (Sandbox or Production).
   */
  public getApiBaseUrl(): string {
    if (this.config.apiUrl) {
      return this.config.apiUrl;
    }
    return this.config.publicKey.startsWith('pub_prod_')
      ? 'https://production.wompi.co/v1'
      : 'https://sandbox.wompi.co/v1';
  }

  /**
   * Queries a single transaction directly from Wompi API by its Wompi transaction ID.
   * Used to verify transaction status when the user returns from Web Checkout before or without webhook delivery.
   */
  public async fetchTransactionById(
    transactionId: string
  ): Promise<WompiWebhookTransaction | null> {
    const cleanId = transactionId.trim();
    if (!cleanId) return null;

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (this.config.privateKey) {
        headers['Authorization'] = `Bearer ${this.config.privateKey}`;
      }

      const response = await fetch(
        `${this.getApiBaseUrl()}/transactions/${encodeURIComponent(cleanId)}`,
        {
          method: 'GET',
          headers,
        }
      );

      if (!response.ok) {
        return null;
      }

      const payload = (await response.json()) as { data?: WompiWebhookTransaction };
      if (!payload?.data || typeof payload.data.id !== 'string') {
        return null;
      }

      return payload.data;
    } catch {
      return null;
    }
  }

  /**
   * Queries transactions directly from Wompi API by internal business reference using the merchant private key.
   */
  public async fetchTransactionsByReference(
    reference: string
  ): Promise<WompiWebhookTransaction[]> {
    const cleanRef = reference.trim();
    if (!cleanRef || !this.config.privateKey) return [];

    try {
      const response = await fetch(
        `${this.getApiBaseUrl()}/transactions?reference=${encodeURIComponent(cleanRef)}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${this.config.privateKey}`,
          },
        }
      );

      if (!response.ok) {
        return [];
      }

      const payload = (await response.json()) as { data?: WompiWebhookTransaction[] };
      return Array.isArray(payload?.data) ? payload.data : [];
    } catch {
      return [];
    }
  }

  /**
   * Generates a unique business reference conforming to Wompi guidelines.
   * Format: ASISCO-<PREFIX>-<TIMESTAMP>-<6_CHAR_HEX>
   * Prefixes MONC, PADC, and PADAC encode that the donor requested a tax certificate (requiere_certificado = true).
   */
  public generateReference(prefix: WompiReferencePrefix = 'DON'): string {
    const timestamp = Date.now();
    const randomHex = randomBytes(3).toString('hex').toUpperCase();
    return `ASISCO-${prefix}-${timestamp}-${randomHex}`;
  }

  /**
   * Decodes the donation type, sponsorship frequency, and certificate preference embedded in the Wompi reference prefix.
   * - MON / MONC: Donación única (sin / con certificado)
   * - PAD / PADC: Padrino mensual (sin / con certificado)
   * - PADA / PADAC: Padrino anual (sin / con certificado)
   */
  public parseReferenceMetadata(reference: string): {
    tipo: 'MONETARIA' | 'RECURRENTE_PADRINO';
    frecuencia?: 'MENSUAL' | 'ANUAL' | undefined;
    requiereCertificado: boolean;
  } {
    const upper = reference.trim().toUpperCase();
    const isSponsorship = upper.startsWith('ASISCO-PAD');
    const isAnnual =
      upper.startsWith('ASISCO-PADA-') || upper.startsWith('ASISCO-PADAC-');
    const requiereCertificado =
      upper.startsWith('ASISCO-MONC-') ||
      upper.startsWith('ASISCO-PADC-') ||
      upper.startsWith('ASISCO-PADAC-');

    return {
      tipo: isSponsorship ? 'RECURRENTE_PADRINO' : 'MONETARIA',
      ...(isSponsorship ? { frecuencia: isAnnual ? 'ANUAL' : 'MENSUAL' } : {}),
      requiereCertificado,
    };
  }

  /**
   * Converts COP decimal currency to integer cents.
   */
  public calculateAmountInCents(amountCOP: number): number {
    return Math.round(amountCOP * 100);
  }

  /**
   * Calculates the SHA-256 integrity signature for the Web Checkout widget.
   */
  public calculateIntegritySignature(
    reference: string,
    amountInCents: number,
    currency = 'COP',
    expirationTime?: string
  ): string {
    const rawString = expirationTime
      ? `${reference}${amountInCents}${currency}${expirationTime}${this.config.integritySecret}`
      : `${reference}${amountInCents}${currency}${this.config.integritySecret}`;

    return createHash('sha256').update(rawString, 'utf8').digest('hex');
  }

  /**
   * Builds the complete checkout metadata bundle for frontend / mobile consumption.
   */
  public buildCheckoutPayload(
    reference: string,
    amountCOP: number,
    redirectUrl?: string,
    expirationTime?: string
  ): WompiCheckoutPayload {
    const amountInCents = this.calculateAmountInCents(amountCOP);
    const signature = this.calculateIntegritySignature(
      reference,
      amountInCents,
      'COP',
      expirationTime
    );

    return {
      reference,
      amountInCents,
      currency: 'COP',
      signature,
      publicKey: this.config.publicKey,
      redirectUrl: redirectUrl ?? this.config.redirectUrl,
      expirationTime,
    };
  }

  /**
   * Traverses an object using dot notation (e.g., 'transaction.id')
   */
  private resolveObjectPath(obj: unknown, path: string): unknown {
    if (!obj || typeof obj !== 'object') return undefined;
    const parts = path.split('.');
    let current: unknown = obj;
    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = (current as Record<string, unknown>)[part];
      } else {
        return undefined;
      }
    }
    return current;
  }

  /**
   * Verifies the authenticity and integrity of an incoming Wompi webhook event
   * using timing-safe comparison to prevent timing attacks.
   */
  public verifyWebhookSignature(event: WompiWebhookEvent): boolean {
    if (
      !event ||
      !event.signature ||
      !Array.isArray(event.signature.properties) ||
      !event.signature.checksum ||
      event.timestamp === undefined ||
      event.timestamp === null
    ) {
      return false;
    }

    let concatenated = '';

    for (const prop of event.signature.properties) {
      const val = this.resolveObjectPath(event.data, prop);
      concatenated += val !== undefined && val !== null ? String(val) : '';
    }

    concatenated += String(event.timestamp);
    concatenated += this.config.eventsSecret;

    const computedChecksum = createHash('sha256').update(concatenated, 'utf8').digest('hex');

    const computedBuffer = Buffer.from(computedChecksum, 'utf8');
    const receivedBuffer = Buffer.from(event.signature.checksum, 'utf8');

    if (computedBuffer.length !== receivedBuffer.length) {
      return false;
    }

    try {
      return timingSafeEqual(computedBuffer, receivedBuffer);
    } catch {
      return false;
    }
  }
}

export const wompiService = new WompiService();
