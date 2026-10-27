// tests/adversarial_tier5_domain.ts
/**
 * ============================================================================
 * TIER 5: ADVERSARIAL COVERAGE HARDENING SUITE
 * Microservice: ms-donations (Asisco Pay)
 * Focus: Domain Logic, Donation Strategies, Gateway Cryptography & Invariants
 * ============================================================================
 */

import assert from 'node:assert';
import { createHash, randomBytes } from 'node:crypto';
import { WompiService } from '../src/services/wompi.service.js';
import { DonationService } from '../src/services/donation.service.js';
import { SponsorshipService } from '../src/services/sponsorship.service.js';
import { InitiativeService } from '../src/services/initiative.service.js';
import { MonetaryDonationStrategy } from '../src/strategies/monetary.strategy.js';
import { InKindDonationStrategy } from '../src/strategies/in-kind.strategy.js';
import { SponsorshipDonationStrategy } from '../src/strategies/sponsorship.strategy.js';
import { DonationStrategyFactory } from '../src/strategies/donation-strategy.factory.js';
import { WebhookController } from '../src/controllers/webhook.controller.js';
import {
  validateCreateDonationDTO,
  assertValidCreateDonationDTO,
  validateDonorDTO,
} from '../src/dtos/donation.dto.js';
import {
  validateCreateSponsorshipDTO,
  assertValidCreateSponsorshipDTO,
} from '../src/dtos/sponsorship.dto.js';
import {
  validateWompiWebhookEvent,
  assertValidWompiWebhookEvent,
  type WompiWebhookEvent,
} from '../src/dtos/webhook.dto.js';
import {
  EstadoTransaccion,
  TipoDonacion,
  TipoCertificado,
  EstadoSuscripcion,
  EstadoEntrega,
  EstadoIniciativa,
  type Donor,
  type Donation,
} from '../src/generated/prisma/client.js';
import {
  ValidationError,
  UnauthorizedError,
  NotFoundError,
  BadRequestError,
} from '../src/utils/errors.js';

console.log('======================================================================');
console.log('   TIER 5 ADVERSARIAL STRESS TEST SUITE: DOMAIN & CRYPTOGRAPHY       ');
console.log('======================================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const gapFindings: Array<{
  category: string;
  vectorId: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  recommendation: string;
}> = [];

async function test(
  category: string,
  vectorId: string,
  name: string,
  fn: () => void | Promise<void>
) {
  totalTests++;
  const label = `[${category}] [${vectorId}] ${name}`;
  try {
    const result = fn();
    if (result && typeof (result as Promise<void>).then === 'function') {
      await result;
    }
    passedTests++;
    console.log(`  PASS: ${label}`);
  } catch (err: unknown) {
    failedTests++;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`  FAIL: ${label} -> ${message}`);
  }
}

function recordGap(gap: {
  category: string;
  vectorId: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  recommendation: string;
}) {
  gapFindings.push(gap);
}

// -----------------------------------------------------------------------------
// Fixture Helpers
// -----------------------------------------------------------------------------
const TEST_INTEGRITY_SECRET = 'test_integrity_secret_xyz123';
const TEST_EVENTS_SECRET = 'test_events_secret_abc456';
const TEST_PUBLIC_KEY = 'pub_test_QWERTY12345';

function createMockDonor(overrides: Partial<Donor> = {}): Donor {
  return {
    id: 'donor-uuid-0001',
    usuario_id: null,
    tipo_persona: 'NATURAL',
    tipo_documento: 'CC',
    numero_documento: '1098765432',
    nombre_razon_social: 'Valentina Restrepo',
    correo: 'valentina.restrepo@example.org',
    celular: '3159876543',
    ciudad: 'Medellin',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function createSignedWebhookEvent(
  transactionData: {
    id: string;
    reference: string;
    amount_in_cents: number;
    status: 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'PENDING';
    currency?: string;
  },
  secret: string = TEST_EVENTS_SECRET,
  timestamp: number = 1714000000,
  properties: string[] = [
    'transaction.id',
    'transaction.status',
    'transaction.amount_in_cents',
  ]
): WompiWebhookEvent {
  const transaction = {
    id: transactionData.id,
    reference: transactionData.reference,
    amount_in_cents: transactionData.amount_in_cents,
    status: transactionData.status,
    currency: transactionData.currency ?? 'COP',
  };

  let concatenated = '';
  for (const prop of properties) {
    const parts = prop.split('.');
    let val: any = { transaction };
    for (const p of parts) {
      val = val ? val[p] : undefined;
    }
    concatenated += val !== undefined && val !== null ? String(val) : '';
  }
  concatenated += String(timestamp);
  concatenated += secret;

  const checksum = createHash('sha256').update(concatenated, 'utf8').digest('hex');

  return {
    event: 'transaction.updated',
    data: { transaction },
    environment: 'test',
    signature: {
      properties,
      checksum,
    },
    timestamp,
    sent_at: new Date(timestamp * 1000).toISOString(),
  };
}

// =============================================================================
// SECTION 1: CRYPTOGRAPHY & TIMING ATTACKS (WompiService)
// =============================================================================

async function runCryptographyStressSuite() {
  const wompi = new WompiService({
    publicKey: TEST_PUBLIC_KEY,
    integritySecret: TEST_INTEGRITY_SECRET,
    eventsSecret: TEST_EVENTS_SECRET,
  });

  // ADV-1.1: Webhook signature verification succeeds with legitimate payload
  await test('Crypto', 'ADV-1.1', 'Authentic Wompi webhook signature passes timingSafeEqual', () => {
    const event = createSignedWebhookEvent({
      id: 'tx_1001',
      reference: 'ASISCO-MON-1714000000-A1B2C3',
      amount_in_cents: 5000000,
      status: 'APPROVED',
    });
    const isValid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(isValid, true, 'Authentic event signature must verify as valid');
  });

  // ADV-1.2: Checksum case sensitivity (uppercase hex rejection)
  await test('Crypto', 'ADV-1.2', 'Uppercase hex checksum evaluation behavior', () => {
    const event = createSignedWebhookEvent({
      id: 'tx_1002',
      reference: 'ASISCO-MON-1714000000-A1B2C3',
      amount_in_cents: 5000000,
      status: 'APPROVED',
    });
    // Transform checksum to uppercase
    event.signature!.checksum = event.signature!.checksum.toUpperCase();
    const isValid = wompi.verifyWebhookSignature(event);

    if (!isValid) {
      recordGap({
        category: 'Cryptography',
        vectorId: 'GAP-CRYPTO-CASE',
        severity: 'LOW',
        title: 'Case-sensitive Hex Checksum Verification',
        description:
          'verifyWebhookSignature compares raw buffers without normalizing hex case to lower-case. If an external gateway emits uppercase hex, valid signatures are rejected.',
        recommendation:
          'Normalize incoming checksum via event.signature.checksum.toLowerCase() prior to Buffer.from comparison.',
      });
    }
    // We document the current behavior: raw buffer comparison rejects uppercase hex
    assert.strictEqual(isValid, false, 'Raw Buffer comparison is case-sensitive');
  });

  // ADV-1.3: Tampered transaction amount in cents breaks signature
  await test('Crypto', 'ADV-1.3', 'Tampered amount_in_cents is rejected cryptographically', () => {
    const event = createSignedWebhookEvent({
      id: 'tx_1003',
      reference: 'ASISCO-MON-1714000000-A1B2C3',
      amount_in_cents: 5000000,
      status: 'APPROVED',
    });
    // Tamper amount from 50,000 COP to 100 COP (10,000 cents) without updating signature
    (event.data.transaction as any).amount_in_cents = 10000;
    const isValid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(isValid, false, 'Tampered amount must fail signature verification');
  });

  // ADV-1.4: Tampered transaction status breaks signature
  await test('Crypto', 'ADV-1.4', 'Tampered status from DECLINED to APPROVED is rejected', () => {
    const event = createSignedWebhookEvent({
      id: 'tx_1004',
      reference: 'ASISCO-MON-1714000000-A1B2C3',
      amount_in_cents: 5000000,
      status: 'DECLINED',
    });
    // Attacker modifies status to APPROVED
    (event.data.transaction as any).status = 'APPROVED';
    const isValid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(isValid, false, 'Tampered status must fail signature verification');
  });

  // ADV-1.5: Missing / malformed signature object in verifyWebhookSignature
  await test('Crypto', 'ADV-1.5', 'Missing signature structure returns false safely', () => {
    const malformedEvent1 = {
      event: 'transaction.updated',
      data: { transaction: { id: 'tx_1', reference: 'REF-1', amount_in_cents: 100, status: 'APPROVED', currency: 'COP' } },
      environment: 'test' as const,
      timestamp: 1714000000,
    };
    const isValid1 = wompi.verifyWebhookSignature(malformedEvent1 as any);
    assert.strictEqual(isValid1, false, 'Event without signature must return false in verifyWebhookSignature');

    const malformedEvent2 = {
      ...malformedEvent1,
      signature: { properties: 'not-an-array' as any, checksum: 'abc' },
    };
    const isValid2 = wompi.verifyWebhookSignature(malformedEvent2 as any);
    assert.strictEqual(isValid2, false, 'Signature with invalid properties must return false');
  });

  // ADV-1.6: Prototype property traversal in properties concatenation
  await test('Crypto', 'ADV-1.6', 'Prototype traversal properties handling', () => {
    const event = createSignedWebhookEvent(
      {
        id: 'tx_1006',
        reference: 'ASISCO-MON-1714000000-A1B2C3',
        amount_in_cents: 5000000,
        status: 'APPROVED',
      },
      TEST_EVENTS_SECRET,
      1714000000,
      ['transaction.id', 'transaction.toString'] // Traversal of Object.prototype
    );
    const isValid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(isValid, true, 'Concatenation resolves prototype or treats as string without crashing');
  });

  // ADV-1.7: Empty properties array allows signature reuse across transactions
  await test('Crypto', 'ADV-1.7', 'Empty properties array binds zero transaction attributes', () => {
    const event = createSignedWebhookEvent(
      {
        id: 'tx_1007',
        reference: 'ASISCO-MON-1714000000-A1B2C3',
        amount_in_cents: 5000000,
        status: 'APPROVED',
      },
      TEST_EVENTS_SECRET,
      1714000000,
      [] // Empty properties!
    );
    const isValidOriginal = wompi.verifyWebhookSignature(event);
    assert.strictEqual(isValidOriginal, true, 'Signature of empty properties passes current implementation');

    // Mutate transaction id, amount, and reference
    (event.data.transaction as any).id = 'tx_malicious_hijack';
    (event.data.transaction as any).amount_in_cents = 99999999;
    (event.data.transaction as any).reference = 'ASISCO-MON-HIJACKED';

    const isValidMutated = wompi.verifyWebhookSignature(event);
    assert.strictEqual(
      isValidMutated,
      true,
      'When properties array is empty, signature is completely decoupled from transaction data'
    );

    recordGap({
      category: 'Cryptography',
      vectorId: 'GAP-CRYPTO-EMPTY-PROPS',
      severity: 'HIGH',
      title: 'Decoupled Signature via Empty or Missing Mandatory Properties',
      description:
        'verifyWebhookSignature allows empty properties array. An attacker can replay or generate a valid signature for an empty property set that validates regardless of transaction id, status, or amount.',
      recommendation:
        "Enforce that event.signature.properties must contain at minimum: 'transaction.id', 'transaction.status', 'transaction.amount_in_cents'.",
    });
  });

  // ADV-1.8: Timing attack guard (different buffer lengths do not invoke timingSafeEqual)
  await test('Crypto', 'ADV-1.8', 'Length mismatch guard prevents RangeError in timingSafeEqual', () => {
    const event = createSignedWebhookEvent({
      id: 'tx_1008',
      reference: 'ASISCO-MON-1714000000-A1B2C3',
      amount_in_cents: 5000000,
      status: 'APPROVED',
    });
    event.signature!.checksum = 'short_checksum'; // length != 64
    assert.doesNotThrow(() => {
      const isValid = wompi.verifyWebhookSignature(event);
      assert.strictEqual(isValid, false, 'Length mismatch must immediately return false');
    });
  });
}

// =============================================================================
// SECTION 2: CURRENCY CONVERSION & PRECISION IN COP (Colombian Pesos)
// =============================================================================

async function runPrecisionAndCurrencyStressSuite() {
  const wompi = new WompiService({
    publicKey: TEST_PUBLIC_KEY,
    integritySecret: TEST_INTEGRITY_SECRET,
  });

  // ADV-2.1: COP cents conversion standard amounts
  await test('Precision', 'ADV-2.1', 'Standard amounts convert accurately to cents', () => {
    assert.strictEqual(wompi.calculateAmountInCents(50000), 5000000); // $50,000 COP -> 5,000,000 cents
    assert.strictEqual(wompi.calculateAmountInCents(120000.5), 12000050); // $120,000.50 COP -> 12,000,050 cents
    assert.strictEqual(wompi.calculateAmountInCents(1000), 100000); // $1,000 COP -> 100,000 cents
  });

  // ADV-2.2: Micro-amount rounding down to zero
  await test('Precision', 'ADV-2.2', 'Micro-amount smaller than 0.005 COP rounds to 0 cents', () => {
    const cents = wompi.calculateAmountInCents(0.004);
    assert.strictEqual(cents, 0, '0.004 COP rounds to 0 cents');

    // Check if DTO validator allows this micro-amount
    const validMicro = validateCreateDonationDTO({
      donor: {
        tipo_persona: 'NATURAL',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
        nombre_razon_social: 'Test Donor',
        correo: 'test@donor.com',
        celular: '3001234567',
        ciudad: 'Bogota',
      },
      tipo: 'MONETARIA',
      monto: 0.004,
      requiere_certificado: false,
      habeas_data: true,
    });

    assert.strictEqual(validMicro.isValid, true, 'DTO currently accepts monto = 0.004 COP');

    recordGap({
      category: 'Precision',
      vectorId: 'GAP-PRECISION-ZERO-CENTS',
      severity: 'MEDIUM',
      title: 'Monetary Micro-amount Rounds to Zero Cents',
      description:
        'Amounts between 0 and 0.0049 COP satisfy monto > 0 but Math.round(amount * 100) truncates to 0 cents, generating valid Wompi checkout signatures for 0 COP.',
      recommendation:
        'Enforce a statutory minimum amount threshold for monetary contributions (e.g., minimum 1,000 COP / 100,000 cents as required by Wompi checkout).',
    });
  });

  // ADV-2.3: Non-finite numbers (Infinity, -Infinity, NaN) in DTOs
  await test('Precision', 'ADV-2.3', 'Non-finite number rejection in monetary donation DTO', () => {
    const infinityDTO = {
      donor: {
        tipo_persona: 'NATURAL',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
        nombre_razon_social: 'Test Donor',
        correo: 'test@donor.com',
        celular: '3001234567',
        ciudad: 'Bogota',
      },
      tipo: 'MONETARIA',
      monto: Infinity,
      requiere_certificado: false,
      habeas_data: true,
    };

    const result = validateCreateDonationDTO(infinityDTO);

    // Check whether Infinity was rejected or accepted
    if (result.isValid) {
      recordGap({
        category: 'Precision',
        vectorId: 'GAP-PRECISION-INFINITY',
        severity: 'MEDIUM',
        title: 'Non-Finite Number (Infinity) Bypasses DTO Validation',
        description:
          "validateCreateDonationDTO checks typeof monto !== 'number' || isNaN(monto) || monto <= 0. In JavaScript, typeof Infinity === 'number', isNaN(Infinity) is false, and Infinity > 0 is true.",
        recommendation:
          'Add !Number.isFinite(monto) check to ensure only finite numeric values are processed.',
      });
    }

    assert.strictEqual(result.isValid, true, 'Demonstrates that Infinity currently bypasses isNaN guard');
  });

  // ADV-2.4: Signature generation with expirationTime ISO-8601 formatting
  await test('Precision', 'ADV-2.4', 'Integrity signature incorporates expirationTime correctly', () => {
    const reference = 'ASISCO-MON-EXP-001';
    const amountInCents = 15000000;
    const expTime = '2026-10-31T23:59:59Z';

    const sigWithoutExp = wompi.calculateIntegritySignature(reference, amountInCents, 'COP');
    const sigWithExp = wompi.calculateIntegritySignature(reference, amountInCents, 'COP', expTime);

    assert.notStrictEqual(sigWithoutExp, sigWithExp, 'Expiration time must alter computed integrity hash');

    // Expected raw formula: reference + amountInCents + currency + expirationTime + integritySecret
    const expectedRaw = `${reference}${amountInCents}COP${expTime}${TEST_INTEGRITY_SECRET}`;
    const expectedHash = createHash('sha256').update(expectedRaw, 'utf8').digest('hex');
    assert.strictEqual(sigWithExp, expectedHash, 'Signature matches Wompi specification for expirationTime');
  });
}

// =============================================================================
// SECTION 3: WEBHOOK SECURITY, SIGNATURE BYPASS & CONTROLLER RESILIENCE
// =============================================================================

async function runWebhookSecurityStressSuite() {
  // ADV-3.1: WEBHOOK SIGNATURE OMISSION AUTHENTICATION BYPASS (CRITICAL GAP)
  await test('WebhookSecurity', 'ADV-3.1', 'Omission of signature property in Webhook payload', async () => {
    // Construct unsigned webhook payload (signature property is omitted completely)
    const unsignedWebhookPayload = {
      event: 'transaction.updated',
      data: {
        transaction: {
          id: 'tx_evil_forged_999',
          reference: 'ASISCO-MON-1714000000-TARGET',
          amount_in_cents: 5000000,
          status: 'APPROVED',
          currency: 'COP',
        },
      },
      environment: 'test',
      timestamp: 1714000000,
      // signature IS OMITTED!
    };

    // 1. Check if DTO validator accepts an unsigned payload
    const validatedEvent = assertValidWompiWebhookEvent(unsignedWebhookPayload);
    assert.strictEqual(
      validatedEvent.signature,
      undefined,
      'DTO validator accepts payload with omitted signature'
    );

    // 2. Check how WebhookController handles this payload
    let serviceCalled = false;
    const mockService = {
      processWompiWebhook: async (_event: WompiWebhookEvent) => {
        serviceCalled = true;
        return {
          success: true,
          processed: true,
          reference: 'ASISCO-MON-1714000000-TARGET',
          status: 'APROBADA',
        };
      },
    } as any;

    const mockWompi = new WompiService({
      publicKey: TEST_PUBLIC_KEY,
      eventsSecret: TEST_EVENTS_SECRET,
    });

    const controller = new WebhookController(mockService, mockWompi);

    let nextError: unknown = null;
    let responseStatus: number | null = null;
    let responseJson: any = null;

    const req: any = { body: unsignedWebhookPayload };
    const res: any = {
      status: (code: number) => {
        responseStatus = code;
        return {
          json: (data: any) => {
            responseJson = data;
          },
        };
      },
    };
    const next: any = (err: unknown) => {
      nextError = err;
    };

    await controller.handleWompiWebhook(req, res, next);

    // Because line 28 in WebhookController has `if (event.signature) { ... }`,
    // when signature is missing, it skips verification entirely!
    assert.strictEqual(
      serviceCalled,
      true,
      'CRITICAL: WebhookController allowed processing of unsigned webhook without throwing UnauthorizedError'
    );
    assert.strictEqual(responseStatus, 200, 'Unsigned webhook succeeded with HTTP 200');
    assert.strictEqual(nextError, null, 'No security exception was passed to next()');

    recordGap({
      category: 'WebhookSecurity',
      vectorId: 'GAP-WEBHOOK-SIGNATURE-BYPASS',
      severity: 'CRITICAL',
      title: 'Authentication Bypass via Webhook Signature Omission',
      description:
        'In src/controllers/webhook.controller.ts line 28: `if (event.signature) { const isAuthentic = this.wompi.verifyWebhookSignature(event); ... }`. If an attacker sends a POST to /api/webhooks/wompi without a signature property, validation succeeds and signature verification is bypassed completely, enabling arbitrary unauthorized transaction approval.',
      recommendation:
        'Enforce mandatory signature in assertValidWompiWebhookEvent or require event.signature in WebhookController, throwing UnauthorizedError if signature is absent or invalid: `if (!event.signature || !this.wompi.verifyWebhookSignature(event)) throw new UnauthorizedError("Valid Wompi webhook signature is required");`.',
    });
  });

  // ADV-3.2: Forged signature rejected with 401
  await test('WebhookSecurity', 'ADV-3.2', 'Forged checksum is rejected with UnauthorizedError (401)', async () => {
    const forgedEvent = createSignedWebhookEvent({
      id: 'tx_tamper_001',
      reference: 'ASISCO-MON-1714000000-TARGET',
      amount_in_cents: 5000000,
      status: 'APPROVED',
    });
    forgedEvent.signature!.checksum = '0000000000000000000000000000000000000000000000000000000000000000';

    const mockService = {
      processWompiWebhook: async () => assert.fail('Service should not be invoked on forged signature'),
    } as any;
    const mockWompi = new WompiService({ eventsSecret: TEST_EVENTS_SECRET });
    const controller = new WebhookController(mockService, mockWompi);

    let caughtError: unknown = null;
    const req: any = { body: forgedEvent };
    const res: any = { status: () => ({ json: () => {} }) };
    const next: any = (err: unknown) => {
      caughtError = err;
    };

    await controller.handleWompiWebhook(req, res, next);
    assert(caughtError instanceof UnauthorizedError, 'Forged signature must yield UnauthorizedError');
    assert.strictEqual((caughtError as UnauthorizedError).statusCode, 401);
  });
}

// =============================================================================
// SECTION 4: STATE TRANSITIONS, IDEMPOTENCY & GATEWAY UNDERPAYMENT (DonationService)
// =============================================================================

async function runStateTransitionsAndIdempotencySuite() {
  // ADV-4.1: Gateway Underpayment Fraud (CRITICAL GAP)
  await test('DomainService', 'ADV-4.1', 'Gateway underpayment fraud detection gap', async () => {
    // Suppose a donor registers a donation for 10,000,000 COP ($10,000,000)
    const storedDonation: Donation = {
      id: 'donation-uuid-big',
      donante_id: 'donor-uuid-0001',
      usuario_id: null,
      iniciativa_id: 'initiative-001',
      suscripcion_id: null,
      monto: 10000000 as any, // 10,000,000 COP
      tipo: TipoDonacion.MONETARIA,
      medio_pago: 'WOMPI',
      referencia: 'ASISCO-MON-10M-REF',
      id_transaccion_pasarela: null,
      estado_transaccion: EstadoTransaccion.PENDIENTE,
      descripcion_especie: null,
      estado_entrega: null,
      requiere_certificado: true,
      fecha_autorizacion_datos: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    let initiativeIncrementAmount: number | null = null;
    let certificateIssued = false;

    // Mock DB
    const mockDb: any = {
      donation: {
        findUnique: async ({ where }: any) => {
          if (where.referencia === 'ASISCO-MON-10M-REF') {
            return { ...storedDonation, certificates: [] };
          }
          return null;
        },
        update: async ({ data }: any) => {
          return {
            ...storedDonation,
            estado_transaccion: data.estado_transaccion,
            id_transaccion_pasarela: data.id_transaccion_pasarela,
          };
        },
      },
      fundraisingInitiative: {
        findUnique: async () => ({ id: 'initiative-001' }),
        update: async ({ data }: any) => {
          initiativeIncrementAmount = data.monto_recaudado.increment;
        },
      },
      donationCertificate: {
        create: async () => {
          certificateIssued = true;
          return { id: 'cert-001' };
        },
      },
      $transaction: async (cb: any) => cb(mockDb),
    };

    const service = new DonationService(mockDb);

    // Attacker initiates transaction at Wompi for only 100 COP (10,000 cents instead of 1,000,000,000 cents)
    const underpaidEvent = createSignedWebhookEvent({
      id: 'tx_underpaid_001',
      reference: 'ASISCO-MON-10M-REF',
      amount_in_cents: 10000, // Only 100 COP!
      status: 'APPROVED',
      currency: 'COP',
    });

    const result = await service.processWompiWebhook(underpaidEvent);

    assert.strictEqual(result.status, EstadoTransaccion.APROBADA);
    assert.strictEqual(certificateIssued, true);
    // The initiative was credited with the stored 10,000,000 COP, even though only 100 COP was paid!
    assert.strictEqual(initiativeIncrementAmount, 10000000);

    recordGap({
      category: 'DomainLogic',
      vectorId: 'GAP-GATEWAY-UNDERPAYMENT',
      severity: 'HIGH',
      title: 'Underpayment / Gateway Amount Mismatch Ignored in Webhook',
      description:
        'processWompiWebhook does not cross-check transaction.amount_in_cents against Math.round(Number(donation.monto) * 100). An attacker who manipulates the checkout transaction to pay 100 COP has their $10,000,000 COP pledge fully approved, credited to the initiative, and certified.',
      recommendation:
        'In processWompiWebhook, verify: `const expectedCents = Math.round(Number(donation.monto) * 100); if (transaction.amount_in_cents !== expectedCents) { throw new BadRequestError("Webhook transaction amount does not match stored donation amount"); }`.',
    });
  });

  // ADV-4.2: Webhook delivered for In-Kind donation reference
  await test('DomainService', 'ADV-4.2', 'In-Kind donation contamination via monetary webhook', async () => {
    const inKindDonation: Donation = {
      id: 'donation-uuid-inkind',
      donante_id: 'donor-uuid-0001',
      usuario_id: null,
      iniciativa_id: null,
      suscripcion_id: null,
      monto: null,
      tipo: TipoDonacion.EN_ESPECIE,
      medio_pago: 'ESPECIE',
      referencia: 'ASISCO-ESP-1714000000-KITS',
      id_transaccion_pasarela: null,
      estado_transaccion: EstadoTransaccion.PENDIENTE,
      descripcion_especie: '50 cuadernos escolares',
      estado_entrega: EstadoEntrega.PENDIENTE_RECEPCION,
      requiere_certificado: true,
      fecha_autorizacion_datos: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    let certificateCreated: any = null;
    const mockDb: any = {
      donation: {
        findUnique: async () => ({ ...inKindDonation, certificates: [] }),
        update: async ({ data }: any) => ({ ...inKindDonation, estado_transaccion: data.estado_transaccion }),
      },
      donationCertificate: {
        create: async ({ data }: any) => {
          certificateCreated = data;
          return { id: 'cert-inkind', ...data };
        },
      },
      $transaction: async (cb: any) => cb(mockDb),
    };

    const service = new DonationService(mockDb);

    const event = createSignedWebhookEvent({
      id: 'tx_inkind_spoof',
      reference: 'ASISCO-ESP-1714000000-KITS',
      amount_in_cents: 0,
      status: 'APPROVED',
    });

    const result = await service.processWompiWebhook(event);

    // It transitioned the in-kind donation to APROBADA and issued a payment certificate
    assert.strictEqual(result.status, EstadoTransaccion.APROBADA);
    assert.strictEqual(certificateCreated?.tipo_certificado, TipoCertificado.COMPROBANTE_PAGO);

    recordGap({
      category: 'DomainLogic',
      vectorId: 'GAP-INKIND-GATEWAY-CONTAMINATION',
      severity: 'MEDIUM',
      title: 'In-Kind Donation Contaminated via Gateway Webhook',
      description:
        'processWompiWebhook does not guard against donation.tipo === TipoDonacion.EN_ESPECIE. In-kind donations are logistical goods that should not transition to APROBADA or receive a COMPROBANTE_PAGO via gateway webhooks.',
      recommendation:
        'Reject webhook processing for EN_ESPECIE donations with a descriptive BadRequestError.',
    });
  });

  // ADV-4.3: Concurrency Race Condition in State Transitions (Check-then-Act)
  await test('DomainService', 'ADV-4.3', 'Check-then-act concurrency window in processWompiWebhook', async () => {
    // Both requests read donation outside $transaction before either commits
    let updateCallCount = 0;
    let certCount = 0;
    let initiativeFundAccruals = 0;

    const baseDonation: Donation = {
      id: 'donation-race-01',
      donante_id: 'donor-uuid-0001',
      usuario_id: null,
      iniciativa_id: 'init-race-01',
      suscripcion_id: null,
      monto: 50000 as any,
      tipo: TipoDonacion.MONETARIA,
      medio_pago: 'WOMPI',
      referencia: 'ASISCO-MON-RACE-001',
      id_transaccion_pasarela: null,
      estado_transaccion: EstadoTransaccion.PENDIENTE,
      descripcion_especie: null,
      estado_entrega: null,
      requiere_certificado: true,
      fecha_autorizacion_datos: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockDb: any = {
      donation: {
        // Simulates concurrent read: both return PENDIENTE
        findUnique: async () => ({ ...baseDonation, certificates: [] }),
        update: async ({ data }: any) => {
          updateCallCount++;
          return { ...baseDonation, estado_transaccion: data.estado_transaccion };
        },
      },
      fundraisingInitiative: {
        findUnique: async () => ({ id: 'init-race-01' }),
        update: async () => {
          initiativeFundAccruals += 50000;
        },
      },
      donationCertificate: {
        create: async () => {
          certCount++;
          return { id: `cert-${certCount}` };
        },
      },
      $transaction: async (cb: any) => cb(mockDb),
    };

    const service = new DonationService(mockDb);

    const event = createSignedWebhookEvent({
      id: 'tx_race_01',
      reference: 'ASISCO-MON-RACE-001',
      amount_in_cents: 5000000,
      status: 'APPROVED',
    });

    // Fire two concurrent webhook processing calls
    await Promise.all([service.processWompiWebhook(event), service.processWompiWebhook(event)]);

    assert.strictEqual(updateCallCount, 2, 'Both threads executed update');
    assert.strictEqual(initiativeFundAccruals, 100000, 'Initiative was double-credited (+100,000 instead of +50,000)');
    assert.strictEqual(certCount, 2, 'Two duplicate certificates were created');

    recordGap({
      category: 'DomainLogic',
      vectorId: 'GAP-CONCURRENCY-DOUBLE-CREDIT',
      severity: 'HIGH',
      title: 'Check-then-Act Race Condition in Webhook Idempotency',
      description:
        'In processWompiWebhook, the idempotency check terminalStates.includes(donation.estado_transaccion) occurs outside $transaction. Concurrent incoming webhook requests both read PENDIENTE and proceed to execute the transaction, leading to double-crediting of initiative funds and duplicate payment certificates.',
      recommendation:
        'Perform the state query and update atomically inside the interactive transaction, or perform a conditional update: `await tx.donation.updateMany({ where: { id: donation.id, estado_transaccion: EstadoTransaccion.PENDIENTE }, data: ... })` and abort if count === 0.',
    });
  });

  // ADV-4.4: Terminal state immutability across sequential deliveries
  await test('DomainService', 'ADV-4.4', 'Sequential duplicate webhook returns idempotentSkip without mutation', async () => {
    const approvedDonation: Donation = {
      id: 'donation-uuid-approved',
      donante_id: 'donor-uuid-0001',
      usuario_id: null,
      iniciativa_id: null,
      suscripcion_id: null,
      monto: 50000 as any,
      tipo: TipoDonacion.MONETARIA,
      medio_pago: 'WOMPI',
      referencia: 'ASISCO-MON-ALREADY-APPROVED',
      id_transaccion_pasarela: 'tx_001',
      estado_transaccion: EstadoTransaccion.APROBADA,
      descripcion_especie: null,
      estado_entrega: null,
      requiere_certificado: true,
      fecha_autorizacion_datos: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    let mutationAttempted = false;
    const mockDb: any = {
      donation: {
        findUnique: async () => ({ ...approvedDonation, certificates: [{ id: 'cert-prev' }] }),
        update: async () => {
          mutationAttempted = true;
        },
      },
      $transaction: async (cb: any) => cb(mockDb),
    };

    const service = new DonationService(mockDb);

    const event = createSignedWebhookEvent({
      id: 'tx_repeat_001',
      reference: 'ASISCO-MON-ALREADY-APPROVED',
      amount_in_cents: 5000000,
      status: 'APPROVED',
    });

    const result = await service.processWompiWebhook(event);

    assert.strictEqual(result.idempotentSkip, true, 'Terminal state must return idempotentSkip: true');
    assert.strictEqual(result.processed, false, 'processed must be false');
    assert.strictEqual(mutationAttempted, false, 'Database must not be mutated on terminal state');
  });

  // ADV-4.5: Non-terminal PENDING status acknowledgment
  await test('DomainService', 'ADV-4.5', 'Gateway PENDING status acknowledged without state mutation', async () => {
    const pendingDonation: Donation = {
      id: 'donation-uuid-pending',
      donante_id: 'donor-uuid-0001',
      usuario_id: null,
      iniciativa_id: null,
      suscripcion_id: null,
      monto: 50000 as any,
      tipo: TipoDonacion.MONETARIA,
      medio_pago: 'WOMPI',
      referencia: 'ASISCO-MON-STILL-PENDING',
      id_transaccion_pasarela: null,
      estado_transaccion: EstadoTransaccion.PENDIENTE,
      descripcion_especie: null,
      estado_entrega: null,
      requiere_certificado: true,
      fecha_autorizacion_datos: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    let mutationAttempted = false;
    const mockDb: any = {
      donation: {
        findUnique: async () => ({ ...pendingDonation, certificates: [] }),
        update: async () => {
          mutationAttempted = true;
        },
      },
      $transaction: async (cb: any) => cb(mockDb),
    };

    const service = new DonationService(mockDb);

    const event = createSignedWebhookEvent({
      id: 'tx_pending_001',
      reference: 'ASISCO-MON-STILL-PENDING',
      amount_in_cents: 5000000,
      status: 'PENDING',
    });

    const result = await service.processWompiWebhook(event);

    assert.strictEqual(result.processed, false);
    assert.strictEqual(result.status, EstadoTransaccion.PENDIENTE);
    assert.strictEqual(mutationAttempted, false, 'PENDING events do not mutate database');
  });
}

// =============================================================================
// SECTION 5: STATUTORY COMPLIANCE & IDENTITY PROFILE INTEGRITY
// =============================================================================

async function runStatutoryComplianceAndIdentitySuite() {
  // ADV-5.1: Habeas Data Statutory Gap in CreateSponsorshipDTO
  await test('Compliance', 'ADV-5.1', 'Habeas Data consent validation in Sponsorship creation', () => {
    const sponsorshipPayload = {
      donor: {
        tipo_persona: 'NATURAL',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
        nombre_razon_social: 'Valentina Restrepo',
        correo: 'valentina@example.org',
        celular: '3159876543',
        ciudad: 'Medellin',
      },
      cuota_mensual: 100000,
      dia_cobro: 15,
      // NO habeas_data field present!
    };

    const result = validateCreateSponsorshipDTO(sponsorshipPayload);
    assert.strictEqual(result.isValid, true, 'CreateSponsorshipDTO currently omits habeas_data enforcement');

    recordGap({
      category: 'StatutoryCompliance',
      vectorId: 'GAP-COMPLIANCE-SPONSORSHIP-HABEAS',
      severity: 'HIGH',
      title: 'Habeas Data (Law 1581 of 2012) Missing in Sponsorship DTO',
      description:
        'CreateSponsorshipDTO and validateCreateSponsorshipDTO (/api/sponsorships) completely omit habeas_data verification, whereas CreateDonationDTO strictly mandates habeas_data: true. Collecting personal donor data without statutory consent exposes the foundation to regulatory penalties.',
      recommendation:
        'Add habeas_data: boolean to CreateSponsorshipDTO and enforce data["habeas_data"] === true in validateCreateSponsorshipDTO.',
    });
  });

  // ADV-5.2: Donor Profile Pollution / Identity Hijacking via unauthenticated checkout
  await test('Compliance', 'ADV-5.2', 'Donor Profile pollution on duplicate document numbers', async () => {
    let upsertUpdateData: any = null;

    const mockDb: any = {
      donor: {
        upsert: async ({ where, update, create }: any) => {
          upsertUpdateData = update;
          return { id: 'donor-1', ...where.tipo_documento_numero_documento, ...update };
        },
      },
    };

    const service = new DonationService(mockDb);

    // Attacker submits donation using victim's document number (CC 1098765432) but attacker's email and name
    await service.upsertDonor({
      tipo_persona: 'NATURAL',
      tipo_documento: 'CC',
      numero_documento: '1098765432',
      nombre_razon_social: 'Attacker Impersonator',
      correo: 'attacker@evil.com',
      celular: '3000000000',
      ciudad: 'Cali',
      usuario_id: 'user-attacker-999',
    });

    assert.strictEqual(upsertUpdateData.correo, 'attacker@evil.com');
    assert.strictEqual(upsertUpdateData.nombre_razon_social, 'Attacker Impersonator');
    assert.strictEqual(upsertUpdateData.usuario_id, 'user-attacker-999');

    recordGap({
      category: 'IdentityManagement',
      vectorId: 'GAP-IDENTITY-PROFILE-POLLUTION',
      severity: 'MEDIUM',
      title: 'Unauthenticated Donor Profile Pollution via Upsert',
      description:
        'upsertDonor unconditionally overwrites nombre_razon_social, correo, celular, ciudad, and usuario_id whenever a donation is made with an existing document number. An attacker knowing a public document number can redirect tax certificates and associate user accounts without authentication.',
      recommendation:
        'Avoid unconditional overwriting of primary contact info (especially email and usuario_id) on existing donor records unless authenticated, or maintain an audit log of contact information updates.',
    });
  });

  // ADV-5.3: Initiative percentage capping at 100%
  await test('DomainLogic', 'ADV-5.3', 'Initiative over-achievement percentage metric calculation', async () => {
    const mockDb: any = {
      fundraisingInitiative: {
        findMany: async () => [
          {
            id: 'init-over-01',
            titulo: 'Comedor Comunitario',
            objetivo: 'Alimentar 500 niños',
            meta_monto: 10000000,
            monto_recaudado: 15000000, // 150% raised!
            fecha_inicio: new Date(),
            fecha_fin: null,
            estado: EstadoIniciativa.ACTIVA,
            createdAt: new Date(),
            _count: { donations: 120, impactReports: 2 },
          },
        ],
      },
    };

    const initiativeService = new InitiativeService(mockDb);
    const initiatives = await initiativeService.getAllInitiatives();

    // Check if percentage was capped at 100 or reflects true 150%
    const computedPercentage = initiatives[0]!.porcentaje_recaudado;
    assert.strictEqual(computedPercentage, 100, 'Math.min(100, ...) caps progress at 100%');

    recordGap({
      category: 'DomainLogic',
      vectorId: 'GAP-METRIC-OVERACHIEVEMENT-CAPPED',
      severity: 'LOW',
      title: 'Fundraising Progress Artificially Capped at 100%',
      description:
        'InitiativeService.getAllInitiatives uses Math.min(100, Math.round((recaudado / meta) * 100)), which hides fundraising surplus when campaigns exceed 100% of their goal.',
      recommendation:
        'Remove Math.min(100, ...) or provide both raw_porcentaje and capped_porcentaje for UI flexibility.',
    });
  });
}

// =============================================================================
// SECTION 6: STRATEGY PATTERN & FACTORY RESILIENCE
// =============================================================================

async function runStrategyPatternResilienceSuite() {
  const wompi = new WompiService();

  // ADV-6.1: Monetary strategy rejects missing/zero/negative amounts
  await test('Strategy', 'ADV-6.1', 'MonetaryStrategy guards against invalid amounts', async () => {
    const strategy = new MonetaryDonationStrategy(wompi, {} as any);
    const donor = createMockDonor();

    await assert.rejects(
      async () => strategy.execute({ tipo: 'MONETARIA', monto: 0 } as any, donor),
      (err: any) => err instanceof ValidationError && err.statusCode === 400
    );

    await assert.rejects(
      async () => strategy.execute({ tipo: 'MONETARIA', monto: -50000 } as any, donor),
      (err: any) => err instanceof ValidationError && err.statusCode === 400
    );
  });

  // ADV-6.2: In-Kind strategy rejects short descriptions (< 5 characters)
  await test('Strategy', 'ADV-6.2', 'InKindStrategy guards against short descriptions', async () => {
    const strategy = new InKindDonationStrategy(wompi, {} as any);
    const donor = createMockDonor();

    await assert.rejects(
      async () => strategy.execute({ tipo: 'EN_ESPECIE', descripcion_especie: 'ropa' } as any, donor),
      (err: any) => err instanceof ValidationError && err.statusCode === 400
    );

    await assert.rejects(
      async () => strategy.execute({ tipo: 'EN_ESPECIE', descripcion_especie: '   ' } as any, donor),
      (err: any) => err instanceof ValidationError && err.statusCode === 400
    );
  });

  // ADV-6.3: Sponsorship strategy validates billing day (1 - 31)
  await test('Strategy', 'ADV-6.3', 'SponsorshipStrategy validates billing day bounds', async () => {
    const strategy = new SponsorshipDonationStrategy(wompi, {} as any);
    const donor = createMockDonor();

    await assert.rejects(
      async () => strategy.execute({ tipo: 'RECURRENTE_PADRINO', monto: 50000, dia_cobro: 0 } as any, donor),
      (err: any) => err instanceof ValidationError && err.statusCode === 400
    );

    await assert.rejects(
      async () => strategy.execute({ tipo: 'RECURRENTE_PADRINO', monto: 50000, dia_cobro: 32 } as any, donor),
      (err: any) => err instanceof ValidationError && err.statusCode === 400
    );
  });

  // ADV-6.4: DonationStrategyFactory throws ValidationError on unsupported types
  await test('Strategy', 'ADV-6.4', 'StrategyFactory rejects unknown donation types with 400', () => {
    const factory = new DonationStrategyFactory();

    assert.throws(
      () => factory.getStrategy('CRYPTOCURRENCY_BITCOIN'),
      (err: any) => err instanceof ValidationError && err.statusCode === 400
    );
  });
}

// =============================================================================
// MAIN TEST HARNESS EXECUTION
// =============================================================================

export async function runTier5AdversarialDomainSuite() {
  console.log('--- Starting Suite 1: Cryptography & Timing Attacks ---');
  await runCryptographyStressSuite();

  console.log('\n--- Starting Suite 2: Precision & Currency Conversion ---');
  await runPrecisionAndCurrencyStressSuite();

  console.log('\n--- Starting Suite 3: Webhook Security & Signature Bypass ---');
  await runWebhookSecurityStressSuite();

  console.log('\n--- Starting Suite 4: State Transitions & Idempotency ---');
  await runStateTransitionsAndIdempotencySuite();

  console.log('\n--- Starting Suite 5: Statutory Compliance & Identity Integrity ---');
  await runStatutoryComplianceAndIdentitySuite();

  console.log('\n--- Starting Suite 6: Strategy Pattern & Factory Resilience ---');
  await runStrategyPatternResilienceSuite();

  console.log('\n======================================================================');
  console.log(`TIER 5 ADVERSARIAL STRESS TEST COMPLETE`);
  console.log(`Total Vectors Evaluated: ${totalTests}`);
  console.log(`Passed Assertions:       ${passedTests}`);
  console.log(`Failed Assertions:       ${failedTests}`);
  console.log(`Gaps & Risks Identified: ${gapFindings.length}`);
  console.log('======================================================================\n');

  console.log('Identified Gaps Summary:');
  for (const gap of gapFindings) {
    console.log(`- [${gap.severity}] ${gap.vectorId}: ${gap.title}`);
  }

  return {
    totalTests,
    passedTests,
    failedTests,
    gapFindings,
  };
}

// Self-executing runner if executed directly
if (process.argv[1]?.endsWith('adversarial_tier5_domain.ts') || process.argv[1]?.endsWith('adversarial_tier5_domain.js')) {
  runTier5AdversarialDomainSuite()
    .then((results) => {
      if (results.failedTests > 0) {
        process.exitCode = 1;
      }
    })
    .catch((err) => {
      console.error('Fatal suite error:', err);
      process.exitCode = 1;
    });
}
