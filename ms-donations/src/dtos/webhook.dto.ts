// src/dtos/webhook.dto.ts
import type { ValidationErrorDetail, ValidationResult } from './common.dto.js';
import { ValidationError } from './common.dto.js';

export type WompiTransactionStatus = 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'PENDING';

export interface WompiCustomerData {
  full_name?: string | undefined;
  phone_number?: string | undefined;
  legal_id?: string | undefined;
  legal_id_type?: string | undefined;
  [key: string]: unknown;
}

export interface WompiWebhookTransaction {
  id: string;
  created_at?: string | undefined;
  finalized_at?: string | null | undefined;
  amount_in_cents: number;
  reference: string;
  customer_email?: string | undefined;
  customer_data?: WompiCustomerData | null | undefined;
  currency: string;
  payment_method_type?: string | undefined;
  status: WompiTransactionStatus;
  status_message?: string | null | undefined;
  payment_method?: Record<string, unknown> | undefined;
  [key: string]: unknown;
}

export interface WompiWebhookSignature {
  properties: string[];
  checksum: string;
  timestamp?: number | undefined;
}

export interface WompiWebhookEvent {
  event: string;
  data: {
    transaction: WompiWebhookTransaction;
    [key: string]: unknown;
  };
  environment: 'test' | 'prod';
  signature: WompiWebhookSignature;
  timestamp: number;
  sent_at?: string | undefined;
}

export interface WebhookProcessingResult {
  success: boolean;
  processed: boolean;
  reference?: string | undefined;
  status?: string | undefined;
  idempotentSkip?: boolean | undefined;
  certificateIssued?: boolean | undefined;
  message?: string | undefined;
  donation?: unknown | undefined;
  certificate?: unknown | undefined;
  taxCertificate?: unknown | undefined;
}

const VALID_WOMPI_STATUSES = new Set<string>(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'PENDING']);

/**
 * Pure TypeScript validator for WompiWebhookEvent.
 */
export function validateWompiWebhookEvent(input: unknown): ValidationResult<WompiWebhookEvent> {
  const details: ValidationErrorDetail[] = [];

  if (!input || typeof input !== 'object') {
    details.push({ field: 'body', message: 'Webhook event payload must be a JSON object' });
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  const data = input as Record<string, unknown>;

  // event
  if (typeof data['event'] !== 'string' || data['event'].trim().length === 0) {
    details.push({ field: 'event', message: 'event string identifier is required' });
  }

  // timestamp
  if (typeof data['timestamp'] !== 'number' || isNaN(data['timestamp'])) {
    details.push({ field: 'timestamp', message: 'Valid numerical timestamp is required' });
  }

  // environment
  if (data['environment'] !== 'test' && data['environment'] !== 'prod') {
    details.push({ field: 'environment', message: "environment must be 'test' or 'prod'" });
  }

  // data & data.transaction
  const eventData = data['data'];
  if (!eventData || typeof eventData !== 'object') {
    details.push({ field: 'data', message: 'data container object is required' });
  } else {
    const rawTx = (eventData as Record<string, unknown>)['transaction'];
    if (!rawTx || typeof rawTx !== 'object') {
      details.push({ field: 'data.transaction', message: 'data.transaction object is required' });
    } else {
      const tx = rawTx as Record<string, unknown>;

      if (typeof tx['id'] !== 'string' || tx['id'].trim().length === 0) {
        details.push({ field: 'data.transaction.id', message: 'Transaction ID is required' });
      }

      if (typeof tx['reference'] !== 'string' || tx['reference'].trim().length === 0) {
        details.push({ field: 'data.transaction.reference', message: 'Transaction reference is required' });
      }

      if (
        typeof tx['amount_in_cents'] !== 'number' ||
        isNaN(tx['amount_in_cents']) ||
        tx['amount_in_cents'] < 0
      ) {
        details.push({
          field: 'data.transaction.amount_in_cents',
          message: 'amount_in_cents must be a non-negative number',
        });
      }

      if (
        typeof tx['status'] !== 'string' ||
        !VALID_WOMPI_STATUSES.has(tx['status'])
      ) {
        details.push({
          field: 'data.transaction.status',
          message: `Transaction status must be one of: ${Array.from(VALID_WOMPI_STATUSES).join(', ')}`,
        });
      }

      if (typeof tx['currency'] !== 'string' || tx['currency'].trim().length === 0) {
        details.push({ field: 'data.transaction.currency', message: 'currency string is required' });
      }
    }
  }

  // signature is required for authentic webhooks
  const rawSig = data['signature'];
  if (!rawSig || typeof rawSig !== 'object') {
    details.push({ field: 'signature', message: 'signature object is required' });
  } else {
    const sig = rawSig as Record<string, unknown>;
    if (!Array.isArray(sig['properties'])) {
      details.push({ field: 'signature.properties', message: 'signature.properties must be an array of strings' });
    }
    if (typeof sig['checksum'] !== 'string' || sig['checksum'].trim().length === 0) {
      details.push({ field: 'signature.checksum', message: 'signature.checksum string is required' });
    }
    if (sig['timestamp'] !== undefined && (typeof sig['timestamp'] !== 'number' || isNaN(sig['timestamp']))) {
      details.push({ field: 'signature.timestamp', message: 'signature.timestamp must be a number' });
    }
  }

  if (details.length > 0) {
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  return {
    isValid: true,
    value: data as unknown as WompiWebhookEvent,
  };
}

/**
 * Asserts Wompi webhook event validity, throwing a standard ValidationError if invalid.
 */
export function assertValidWompiWebhookEvent(input: unknown): WompiWebhookEvent {
  const result = validateWompiWebhookEvent(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Webhook event validation failed', result.details ?? []);
  }
  return result.value;
}
