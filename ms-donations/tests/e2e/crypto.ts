/**
 * Cryptographic helpers for Wompi Integration Verification
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import type { WompiWebhookEvent } from './types.js';

/**
 * Calculates SHA-256 integrity signature for Wompi Web Checkout widget
 * Formula: SHA256(reference + amountInCents + currency + [expirationTime] + integritySecret)
 */
export function calculateIntegritySignature(
  reference: string,
  amountInCents: number,
  currency = 'COP',
  integritySecret: string,
  expirationTime?: string
): string {
  const rawString = expirationTime
    ? `${reference}${amountInCents}${currency}${expirationTime}${integritySecret}`
    : `${reference}${amountInCents}${currency}${integritySecret}`;

  return createHash('sha256').update(rawString, 'utf8').digest('hex');
}

/**
 * Traverses an object using dot notation (e.g., 'transaction.id')
 */
export function resolveObjectPath(obj: any, path: string): any {
  if (!obj || typeof obj !== 'object') return undefined;
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return current;
}

/**
 * Computes Wompi Webhook Checksum according to Wompi Event Verification specs:
 * Concatenates specified properties from event.data, followed by timestamp, followed by WOMPI_EVENTS_SECRET.
 * Computes SHA-256 hex digest.
 */
export function calculateWebhookChecksum(
  data: Record<string, any>,
  properties: string[],
  timestamp: number,
  eventsSecret: string
): string {
  let concatenated = '';

  for (const prop of properties) {
    const val = resolveObjectPath(data, prop);
    concatenated += val !== undefined && val !== null ? String(val) : '';
  }

  concatenated += String(timestamp);
  concatenated += eventsSecret;

  return createHash('sha256').update(concatenated, 'utf8').digest('hex');
}

/**
 * Creates a signed Wompi Webhook event with a valid signature object.
 */
export function createSignedWebhookEvent(
  transaction: {
    id: string;
    reference: string;
    amount_in_cents: number;
    status: 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'PENDING';
    customer_email?: string;
    currency?: string;
    payment_method_type?: string;
    status_message?: string | null;
  },
  eventsSecret: string,
  timestamp = Math.floor(Date.now() / 1000),
  customProperties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents']
): WompiWebhookEvent {
  const data = {
    transaction: {
      id: transaction.id,
      amount_in_cents: transaction.amount_in_cents,
      reference: transaction.reference,
      customer_email: transaction.customer_email || 'donante@asisco.org',
      currency: transaction.currency || 'COP',
      payment_method_type: transaction.payment_method_type || 'CARD',
      status: transaction.status,
      status_message: transaction.status_message ?? (transaction.status === 'APPROVED' ? 'Aprobada' : 'Transacción declinada'),
    },
  };

  const checksum = calculateWebhookChecksum(data, customProperties, timestamp, eventsSecret);

  return {
    event: 'transaction.updated',
    data,
    environment: 'test',
    signature: {
      properties: customProperties,
      checksum,
    },
    timestamp,
    sent_at: new Date(timestamp * 1000).toISOString(),
  };
}

/**
 * Timing-safe string comparison
 */
export function safeCompareStrings(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
