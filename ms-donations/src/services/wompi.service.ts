// src/services/wompi.service.ts
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { WompiCheckoutPayload } from '../dtos/donation.dto.js';
import type { WompiWebhookEvent } from '../dtos/webhook.dto.js';

export interface IWompiConfig {
  publicKey: string;
  privateKey?: string | undefined;
  integritySecret: string;
  eventsSecret: string;
  redirectUrl?: string | undefined;
}

export interface IWompiService {
  generateReference(prefix?: 'MON' | 'ESP' | 'PAD' | 'DON'): string;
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
}

export class WompiService implements IWompiService {
  private readonly config: IWompiConfig;

  constructor(config?: Partial<IWompiConfig>) {
    this.config = {
      publicKey: config?.publicKey ?? process.env['WOMPI_PUBLIC_KEY'] ?? 'pub_test_QWERTY12345',
      privateKey: config?.privateKey ?? process.env['WOMPI_PRIVATE_KEY'] ?? '',
      integritySecret:
        config?.integritySecret ??
        process.env['WOMPI_INTEGRITY_SECRET'] ??
        'test_integrity_secret_xyz123',
      eventsSecret:
        config?.eventsSecret ?? process.env['WOMPI_EVENTS_SECRET'] ?? 'test_events_secret_abc456',
      redirectUrl:
        config?.redirectUrl ??
        process.env['WOMPI_REDIRECT_URL'] ??
        'http://localhost:5173/donations/status',
    };
  }

  /**
   * Generates a unique business reference conforming to Wompi guidelines.
   * Format: ASISCO-<PREFIX>-<TIMESTAMP>-<6_CHAR_HEX>
   */
  public generateReference(prefix: 'MON' | 'ESP' | 'PAD' | 'DON' = 'DON'): string {
    const timestamp = Date.now();
    const randomHex = randomBytes(3).toString('hex').toUpperCase();
    return `ASISCO-${prefix}-${timestamp}-${randomHex}`;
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
