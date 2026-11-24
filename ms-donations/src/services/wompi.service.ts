// src/services/wompi.service.ts
import 'dotenv/config';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { WompiCheckoutPayload } from '../dtos/donation.dto.js';
import type { WompiWebhookEvent, WompiWebhookTransaction } from '../dtos/webhook.dto.js';
import { BadRequestError } from '../utils/errors.js';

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
  | 'PADAU'
  | 'PADAUC'
  | 'PADA'
  | 'PADAC'
  | 'PADAAU'
  | 'PADAAUC'
  | 'DON';

export interface WompiAcceptanceTokens {
  acceptanceToken: string;
  acceptPersonalData: string;
  permalink?: string | undefined;
  personalDataPermalink?: string | undefined;
}

export interface WompiCardTokenInput {
  number: string;
  cvc: string;
  exp_month: string;
  exp_year: string;
  card_holder: string;
}

export interface WompiTokenizeResult {
  id: string;
  status: string;
  type: 'CARD' | 'NEQUI';
  brand?: string | undefined;
  lastFour?: string | undefined;
}

export interface WompiPaymentSourceResult {
  id: number | string;
  type: 'CARD' | 'NEQUI';
  status: string;
  token: string;
  customerEmail: string;
}

export interface IWompiService {
  generateReference(prefix?: WompiReferencePrefix): string;
  parseReferenceMetadata?(reference: string): {
    tipo: 'MONETARIA' | 'RECURRENTE_PADRINO';
    frecuencia?: 'MENSUAL' | 'ANUAL' | undefined;
    requiereCertificado: boolean;
    pagoAutomatico?: boolean | undefined;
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
  getMerchantAcceptanceTokens?(): Promise<WompiAcceptanceTokens>;
  tokenizeCard?(card: WompiCardTokenInput): Promise<WompiTokenizeResult>;
  tokenizeNequi?(phoneNumber: string): Promise<WompiTokenizeResult>;
  createPaymentSource?(params: {
    type: 'CARD' | 'NEQUI';
    token: string;
    customerEmail: string;
    acceptanceToken?: string | undefined;
    acceptPersonalData?: string | undefined;
  }): Promise<WompiPaymentSourceResult>;
  createRecurringTransaction?(params: {
    paymentSourceId: number | string;
    amountCOP: number;
    customerEmail: string;
    reference: string;
    installments?: number | undefined;
    acceptanceToken?: string | undefined;
    acceptPersonalData?: string | undefined;
  }): Promise<WompiWebhookTransaction>;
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
   * Step 1 of Wompi Subscriptions / Payment Sources:
   * Fetches presigned acceptance tokens (END_USER_POLICY and PERSONAL_DATA_AUTH)
   * required by Wompi Colombia API for creating payment_sources and recurring transactions.
   * GET /v1/merchants/{public_key}
   */
  public async getMerchantAcceptanceTokens(): Promise<WompiAcceptanceTokens> {
    const response = await fetch(
      `${this.getApiBaseUrl()}/merchants/${encodeURIComponent(this.config.publicKey)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      }
    );

    if (!response.ok) {
      throw new BadRequestError(
        `No se pudieron obtener los tokens de aceptación de Wompi (HTTP ${response.status})`
      );
    }

    const payload = (await response.json()) as {
      data?: {
        presigned_acceptance?: { acceptance_token?: string; permalink?: string };
        presigned_personal_data_auth?: { acceptance_token?: string; permalink?: string };
      };
    };

    const acceptanceToken = payload?.data?.presigned_acceptance?.acceptance_token ?? '';
    const acceptPersonalData =
      payload?.data?.presigned_personal_data_auth?.acceptance_token ?? '';

    if (!acceptanceToken) {
      throw new BadRequestError('Wompi no devolvió un acceptance_token válido para el comercio');
    }

    return {
      acceptanceToken,
      acceptPersonalData,
      permalink: payload?.data?.presigned_acceptance?.permalink,
      personalDataPermalink: payload?.data?.presigned_personal_data_auth?.permalink,
    };
  }

  /**
   * Step 2a of Wompi Subscriptions:
   * Tokenizes a credit/debit card via Wompi API (`POST /v1/tokens/cards`) using the merchant Public Key.
   * Returns a temporary card token (e.g. `tok_test_...`) to be converted into a reusable Payment Source.
   */
  public async tokenizeCard(card: WompiCardTokenInput): Promise<WompiTokenizeResult> {
    const cleanNumber = String(card.number || '').replace(/\s+/g, '');
    const cleanExpMonth = String(card.exp_month || '').trim().padStart(2, '0');
    const cleanExpYear = String(card.exp_year || '').trim().slice(-2);
    const cleanCvc = String(card.cvc || '').trim();
    const cleanHolder = String(card.card_holder || '').trim();

    if (!cleanNumber || !cleanExpMonth || !cleanExpYear || !cleanCvc || !cleanHolder) {
      throw new BadRequestError(
        'Faltan datos requeridos de la tarjeta (number, cvc, exp_month, exp_year, card_holder)'
      );
    }

    const response = await fetch(`${this.getApiBaseUrl()}/tokens/cards`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${this.config.publicKey}`,
      },
      body: JSON.stringify({
        number: cleanNumber,
        cvc: cleanCvc,
        exp_month: cleanExpMonth,
        exp_year: cleanExpYear,
        card_holder: cleanHolder,
      }),
    });

    const payload = (await response.json().catch(() => null)) as {
      status?: string;
      data?: {
        id?: string;
        status?: string;
        brand?: string;
        last_four?: string;
      };
      error?: { reason?: string; messages?: Record<string, string[]> };
    } | null;

    if (!response.ok || !payload?.data?.id) {
      const msg =
        payload?.error?.reason ||
        (payload?.error?.messages ? JSON.stringify(payload.error.messages) : null) ||
        `Error al tokenizar tarjeta en Wompi (HTTP ${response.status})`;
      throw new BadRequestError(msg);
    }

    return {
      id: payload.data.id,
      status: payload.data.status ?? payload.status ?? 'CREATED',
      type: 'CARD',
      brand: payload.data.brand,
      lastFour: payload.data.last_four,
    };
  }

  /**
   * Step 2b of Wompi Subscriptions:
   * Tokenizes a Nequi account via Wompi API (`POST /v1/tokens/nequi`) using the merchant Public Key.
   */
  public async tokenizeNequi(phoneNumber: string): Promise<WompiTokenizeResult> {
    const cleanPhone = String(phoneNumber || '')
      .replace(/^\+?57/, '')
      .replace(/\D/g, '');

    if (cleanPhone.length !== 10) {
      throw new BadRequestError(
        'Para tokenizar Nequi en Wompi se requiere un número celular colombiano de 10 dígitos'
      );
    }

    const response = await fetch(`${this.getApiBaseUrl()}/tokens/nequi`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${this.config.publicKey}`,
      },
      body: JSON.stringify({ phone_number: cleanPhone }),
    });

    const payload = (await response.json().catch(() => null)) as {
      data?: { id?: string; status?: string };
      error?: { reason?: string; messages?: Record<string, string[]> };
    } | null;

    if (!response.ok || !payload?.data?.id) {
      const msg =
        payload?.error?.reason ||
        (payload?.error?.messages ? JSON.stringify(payload.error.messages) : null) ||
        `Error al tokenizar cuenta Nequi en Wompi (HTTP ${response.status})`;
      throw new BadRequestError(msg);
    }

    return {
      id: payload.data.id,
      status: payload.data.status ?? 'PENDING',
      type: 'NEQUI',
    };
  }

  /**
   * Step 3 of Wompi Subscriptions:
   * Creates a long-lived reusable Payment Source (`POST /v1/payment_sources`) using the merchant Private Key.
   * Returns the `payment_source_id` that is persisted in `sponsorship.token_metodo_pago` for future recurring charges.
   */
  public async createPaymentSource(params: {
    type: 'CARD' | 'NEQUI';
    token: string;
    customerEmail: string;
    acceptanceToken?: string | undefined;
    acceptPersonalData?: string | undefined;
  }): Promise<WompiPaymentSourceResult> {
    if (!this.config.privateKey) {
      throw new BadRequestError('WOMPI_PRIVATE_KEY no está configurada para crear fuentes de pago');
    }

    let acceptanceToken = params.acceptanceToken?.trim() || '';
    let acceptPersonalData = params.acceptPersonalData?.trim() || '';

    if (!acceptanceToken) {
      const tokens = await this.getMerchantAcceptanceTokens();
      acceptanceToken = tokens.acceptanceToken;
      if (!acceptPersonalData && tokens.acceptPersonalData) {
        acceptPersonalData = tokens.acceptPersonalData;
      }
    }

    const bodyPayload: Record<string, unknown> = {
      type: params.type,
      token: params.token.trim(),
      customer_email: params.customerEmail.trim().toLowerCase(),
      acceptance_token: acceptanceToken,
      ...(acceptPersonalData ? { accept_personal_data: acceptPersonalData } : {}),
    };

    const response = await fetch(`${this.getApiBaseUrl()}/payment_sources`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${this.config.privateKey}`,
      },
      body: JSON.stringify(bodyPayload),
    });

    const payload = (await response.json().catch(() => null)) as {
      data?: {
        id?: number | string;
        type?: 'CARD' | 'NEQUI';
        status?: string;
        token?: string;
        customer_email?: string;
      };
      error?: { reason?: string; messages?: Record<string, string[]> };
    } | null;

    if (!response.ok || payload?.data?.id === undefined) {
      const msg =
        payload?.error?.reason ||
        (payload?.error?.messages ? JSON.stringify(payload.error.messages) : null) ||
        `Error al crear la fuente de pago (payment_source) en Wompi (HTTP ${response.status})`;
      throw new BadRequestError(msg);
    }

    return {
      id: payload.data.id,
      type: payload.data.type ?? params.type,
      status: payload.data.status ?? 'AVAILABLE',
      token: payload.data.token ?? params.token,
      customerEmail: payload.data.customer_email ?? params.customerEmail,
    };
  }

  /**
   * Step 4 of Wompi Subscriptions:
   * Executes an automated recurring charge (`POST /v1/transactions`) against a stored `payment_source_id`
   * without requiring customer intervention.
   */
  public async createRecurringTransaction(params: {
    paymentSourceId: number | string;
    amountCOP: number;
    customerEmail: string;
    reference: string;
    installments?: number | undefined;
    acceptanceToken?: string | undefined;
    acceptPersonalData?: string | undefined;
  }): Promise<WompiWebhookTransaction> {
    if (!this.config.privateKey) {
      throw new BadRequestError('WOMPI_PRIVATE_KEY no está configurada para ejecutar cobros recurrentes');
    }

    const numericSourceId = Number(params.paymentSourceId);
    if (isNaN(numericSourceId) || numericSourceId <= 0) {
      throw new BadRequestError(
        `El identificador de fuente de pago de Wompi (payment_source_id='${params.paymentSourceId}') debe ser numérico`
      );
    }

    const amountInCents = this.calculateAmountInCents(params.amountCOP);
    if (amountInCents <= 0) {
      throw new BadRequestError('El monto del cobro recurrente debe ser mayor a 0');
    }

    let acceptanceToken = params.acceptanceToken?.trim() || '';
    let acceptPersonalData = params.acceptPersonalData?.trim() || '';

    if (!acceptanceToken) {
      const tokens = await this.getMerchantAcceptanceTokens();
      acceptanceToken = tokens.acceptanceToken;
      if (!acceptPersonalData && tokens.acceptPersonalData) {
        acceptPersonalData = tokens.acceptPersonalData;
      }
    }

    const signature = this.calculateIntegritySignature(
      params.reference,
      amountInCents,
      'COP'
    );

    const txBody: Record<string, unknown> = {
      amount_in_cents: amountInCents,
      currency: 'COP',
      signature,
      customer_email: params.customerEmail.trim().toLowerCase(),
      payment_method: {
        installments: params.installments ?? 1,
      },
      payment_source_id: numericSourceId,
      reference: params.reference,
      recurrent: true,
      acceptance_token: acceptanceToken,
      ...(acceptPersonalData ? { accept_personal_data: acceptPersonalData } : {}),
    };

    const response = await fetch(`${this.getApiBaseUrl()}/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${this.config.privateKey}`,
      },
      body: JSON.stringify(txBody),
    });

    const payload = (await response.json().catch(() => null)) as {
      data?: WompiWebhookTransaction;
      error?: { reason?: string; messages?: Record<string, string[]> };
    } | null;

    if (!response.ok || !payload?.data?.id) {
      const msg =
        payload?.error?.reason ||
        (payload?.error?.messages ? JSON.stringify(payload.error.messages) : null) ||
        `Error al ejecutar cobro recurrente en Wompi (HTTP ${response.status})`;
      throw new BadRequestError(msg);
    }

    return payload.data;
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
    pagoAutomatico?: boolean | undefined;
  } {
    const upper = reference.trim().toUpperCase();
    const isSponsorship = upper.startsWith('ASISCO-PAD');
    const isAnnual =
      upper.startsWith('ASISCO-PADA-') ||
      upper.startsWith('ASISCO-PADAC-') ||
      upper.startsWith('ASISCO-PADAAU-') ||
      upper.startsWith('ASISCO-PADAAUC-');
    const pagoAutomatico =
      upper.startsWith('ASISCO-PADAU-') ||
      upper.startsWith('ASISCO-PADAUC-') ||
      upper.startsWith('ASISCO-PADAAU-') ||
      upper.startsWith('ASISCO-PADAAUC-');
    const requiereCertificado =
      upper.startsWith('ASISCO-MONC-') ||
      upper.startsWith('ASISCO-PADC-') ||
      upper.startsWith('ASISCO-PADAC-') ||
      upper.startsWith('ASISCO-PADAUC-') ||
      upper.startsWith('ASISCO-PADAAUC-');

    return {
      tipo: isSponsorship ? 'RECURRENTE_PADRINO' : 'MONETARIA',
      ...(isSponsorship
        ? {
            frecuencia: isAnnual ? 'ANUAL' : 'MENSUAL',
            pagoAutomatico,
          }
        : {}),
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
   * Calculates the SHA-256 integrity signature for the Web Checkout widget or API transaction.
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
