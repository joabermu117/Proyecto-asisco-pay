// tests/empirical_m2_wompi_challenge.ts
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import { WompiService } from '../src/services/wompi.service.js';
import { DonationService } from '../src/services/donation.service.js';
import { EstadoTransaccion, TipoCertificado, TipoPersona, TipoDocumento, TipoDonacion } from '../src/generated/prisma/client.js';
import type { WompiWebhookEvent } from '../src/dtos/webhook.dto.js';
import { BadRequestError, NotFoundError } from '../src/utils/errors.js';

console.log('===============================================================');
console.log('   EMPIRICAL CHALLENGER 2: WOMPI CRYPTO & IDEMPOTENCY SUITE   ');
console.log('===============================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures: Array<{ suite: string; name: string; error: string }> = [];

function test(suite: string, name: string, fn: () => void | Promise<void>) {
  totalTests++;
  const label = `[${suite}] ${name}`;
  try {
    const res = fn();
    if (res && typeof res.then === 'function') {
      return res
        .then(() => {
          passedTests++;
          console.log(`  PASS: ${label}`);
        })
        .catch((err: any) => {
          failedTests++;
          console.error(`  FAIL: ${label} -> ${err.message || err}`);
          failures.push({ suite, name, error: err.message || String(err) });
        });
    } else {
      passedTests++;
      console.log(`  PASS: ${label}`);
    }
  } catch (err: any) {
    failedTests++;
    console.error(`  FAIL: ${label} -> ${err.message || err}`);
    failures.push({ suite, name, error: err.message || String(err) });
  }
}

// Helper: build a realistic Wompi Webhook event
function createMockWompiWebhook(
  reference: string,
  amountInCents: number,
  status: 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'PENDING',
  secret: string,
  timestamp: number = 1714000000
): WompiWebhookEvent {
  const transactionId = `tx_${reference.toLowerCase()}_001`;
  const properties = [
    'transaction.id',
    'transaction.status',
    'transaction.amount_in_cents',
  ];

  const raw = `${transactionId}${status}${amountInCents}${timestamp}${secret}`;
  const checksum = createHash('sha256').update(raw, 'utf8').digest('hex');

  return {
    event: 'transaction.updated',
    data: {
      transaction: {
        id: transactionId,
        amount_in_cents: amountInCents,
        reference,
        customer_email: 'donor@example.org',
        currency: 'COP',
        payment_method_type: 'CARD',
        status: status as any,
        status_message: status === 'APPROVED' ? 'Aprobada' : 'Rechazada',
      },
    },
    environment: 'test',
    signature: {
      properties,
      checksum,
    },
    timestamp,
  };
}

async function runAll() {
  const TEST_INTEGRITY_SECRET = 'test_integrity_sec_abc123';
  const TEST_EVENTS_SECRET = 'test_events_sec_xyz789';
  const TEST_PUBLIC_KEY = 'pub_test_V3nd0rK3y';

  const wompi = new WompiService({
    publicKey: TEST_PUBLIC_KEY,
    integritySecret: TEST_INTEGRITY_SECRET,
    eventsSecret: TEST_EVENTS_SECRET,
    redirectUrl: 'https://fundacionasisco.org/checkout/done',
  });

  // =========================================================================
  // SUITE 1: REFERENCE GENERATION & AMOUNT IN CENTS
  // =========================================================================
  console.log('--- SUITE 1: Reference Generation & Cents Conversion ---');

  test('SUITE 1', 'generates references with requested prefixes', () => {
    const monRef = wompi.generateReference('MON');
    const espRef = wompi.generateReference('ESP');
    const padRef = wompi.generateReference('PAD');
    const donRef = wompi.generateReference();

    assert.match(monRef, /^ASISCO-MON-\d+-[0-9A-F]{6}$/);
    assert.match(espRef, /^ASISCO-ESP-\d+-[0-9A-F]{6}$/);
    assert.match(padRef, /^ASISCO-PAD-\d+-[0-9A-F]{6}$/);
    assert.match(donRef, /^ASISCO-DON-\d+-[0-9A-F]{6}$/);
  });

  test('SUITE 1', 'generates 1,000 unique references without collisions', () => {
    const set = new Set<string>();
    const count = 1000;
    for (let i = 0; i < count; i++) {
      const ref = wompi.generateReference('MON');
      assert.strictEqual(set.has(ref), false, `Collision detected on ${ref}`);
      set.add(ref);
    }
    assert.strictEqual(set.size, count);
  });

  test('SUITE 1', 'converts COP to integer cents accurately', () => {
    assert.strictEqual(wompi.calculateAmountInCents(50000), 5000000);
    assert.strictEqual(wompi.calculateAmountInCents(125000.5), 12500050);
    assert.strictEqual(wompi.calculateAmountInCents(0), 0);
    assert.strictEqual(wompi.calculateAmountInCents(0.99), 99);
    assert.strictEqual(wompi.calculateAmountInCents(100.333), 10033);
  });

  // =========================================================================
  // SUITE 2: INTEGRITY SIGNATURE TEST VECTORS (SHA-256)
  // =========================================================================
  console.log('\n--- SUITE 2: Integrity Signature Test Vectors ---');

  test('SUITE 2', 'matches exact SHA-256 test vector (Standard COP without expiration)', () => {
    const ref = 'ASISCO-MON-1714000000-ABCDEF';
    const amountInCents = 5000000;
    const currency = 'COP';

    // Manual expected calculation: SHA256(ref + amountInCents + currency + secret)
    const expectedInput = `${ref}${amountInCents}${currency}${TEST_INTEGRITY_SECRET}`;
    const expectedHash = createHash('sha256').update(expectedInput, 'utf8').digest('hex');

    const actualHash = wompi.calculateIntegritySignature(ref, amountInCents, currency);
    assert.strictEqual(actualHash, expectedHash);
    assert.strictEqual(actualHash.length, 64);
  });

  test('SUITE 2', 'matches exact SHA-256 test vector with expirationTime', () => {
    const ref = 'ASISCO-MON-EXP-12345';
    const amountInCents = 2500000;
    const currency = 'COP';
    const expiration = '2026-12-31T23:59:59.000Z';

    const expectedInput = `${ref}${amountInCents}${currency}${expiration}${TEST_INTEGRITY_SECRET}`;
    const expectedHash = createHash('sha256').update(expectedInput, 'utf8').digest('hex');

    const actualHash = wompi.calculateIntegritySignature(ref, amountInCents, currency, expiration);
    assert.strictEqual(actualHash, expectedHash);
  });

  test('SUITE 2', '1-bit difference in secret/amount completely alters integrity signature', () => {
    const ref = 'ASISCO-MON-AVALANCHE-1';
    const sig1 = wompi.calculateIntegritySignature(ref, 5000000, 'COP');
    const sig2 = wompi.calculateIntegritySignature(ref, 5000001, 'COP');
    const sig3 = wompi.calculateIntegritySignature(ref + 'X', 5000000, 'COP');

    assert.notStrictEqual(sig1, sig2);
    assert.notStrictEqual(sig1, sig3);
  });

  test('SUITE 2', 'buildCheckoutPayload produces fully formed compliant bundle', () => {
    const ref = 'ASISCO-MON-PAYLOAD-001';
    const amountCOP = 75000;
    const payload = wompi.buildCheckoutPayload(ref, amountCOP);

    assert.strictEqual(payload.reference, ref);
    assert.strictEqual(payload.amountInCents, 7500000);
    assert.strictEqual(payload.currency, 'COP');
    assert.strictEqual(payload.publicKey, TEST_PUBLIC_KEY);
    assert.strictEqual(payload.redirectUrl, 'https://fundacionasisco.org/checkout/done');
    assert.strictEqual(typeof payload.signature, 'string');
    assert.strictEqual(payload.signature.length, 64);

    // Verify signature inside payload matches manual calculation
    const expectedSig = wompi.calculateIntegritySignature(ref, 7500000, 'COP');
    assert.strictEqual(payload.signature, expectedSig);
  });

  // =========================================================================
  // SUITE 3: WEBHOOK CHECKSUM VERIFICATION & ADVERSARIAL FORGERY
  // =========================================================================
  console.log('\n--- SUITE 3: Webhook Checksum Verification & Forgery Defense ---');

  test('SUITE 3', 'valid webhook event returns true', () => {
    const event = createMockWompiWebhook('ASISCO-MON-OK-001', 5000000, 'APPROVED', TEST_EVENTS_SECRET);
    const valid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(valid, true);
  });

  test('SUITE 3', 'forged transaction.id is rejected (returns false)', () => {
    const event = createMockWompiWebhook('ASISCO-MON-FORGE-ID', 5000000, 'APPROVED', TEST_EVENTS_SECRET);
    event.data.transaction.id = 'tx_forged_hacker_id';
    const valid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(valid, false);
  });

  test('SUITE 3', 'forged transaction.amount_in_cents is rejected (returns false)', () => {
    const event = createMockWompiWebhook('ASISCO-MON-FORGE-AMT', 5000000, 'APPROVED', TEST_EVENTS_SECRET);
    event.data.transaction.amount_in_cents = 100; // Hacker attempts paying 1 COP
    const valid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(valid, false);
  });

  test('SUITE 3', 'forged transaction.status is rejected (DECLINED altered to APPROVED)', () => {
    const event = createMockWompiWebhook('ASISCO-MON-FORGE-STAT', 5000000, 'DECLINED', TEST_EVENTS_SECRET);
    event.data.transaction.status = 'APPROVED' as any; // Tamper status without altering checksum
    const valid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(valid, false);
  });

  test('SUITE 3', 'tampered timestamp is rejected (replay defense)', () => {
    const event = createMockWompiWebhook('ASISCO-MON-FORGE-TIME', 5000000, 'APPROVED', TEST_EVENTS_SECRET);
    event.timestamp = event.timestamp + 1000;
    const valid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(valid, false);
  });

  test('SUITE 3', 'forged checksum string is rejected', () => {
    const event = createMockWompiWebhook('ASISCO-MON-FORGE-CS', 5000000, 'APPROVED', TEST_EVENTS_SECRET);
    event.signature.checksum = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const valid = wompi.verifyWebhookSignature(event);
    assert.strictEqual(valid, false);
  });

  test('SUITE 3', 'wrong event secret in service configuration rejects event', () => {
    const attackerWompi = new WompiService({
      eventsSecret: 'different_wrong_secret',
    });
    const event = createMockWompiWebhook('ASISCO-MON-SECRET-MISMATCH', 5000000, 'APPROVED', TEST_EVENTS_SECRET);
    const valid = attackerWompi.verifyWebhookSignature(event);
    assert.strictEqual(valid, false);
  });

  test('SUITE 3', 'empty or missing properties handled safely without crashing', () => {
    // 1. null event
    assert.strictEqual(wompi.verifyWebhookSignature(null as any), false);

    // 2. undefined event
    assert.strictEqual(wompi.verifyWebhookSignature(undefined as any), false);

    // 3. missing signature
    assert.strictEqual(wompi.verifyWebhookSignature({} as any), false);

    // 4. missing properties
    assert.strictEqual(
      wompi.verifyWebhookSignature({
        signature: { checksum: 'abc' },
        timestamp: 123,
      } as any),
      false
    );

    // 5. non-array properties
    assert.strictEqual(
      wompi.verifyWebhookSignature({
        signature: { properties: 'transaction.id' as any, checksum: 'abc' },
        timestamp: 123,
      } as any),
      false
    );

    // 6. missing checksum
    assert.strictEqual(
      wompi.verifyWebhookSignature({
        signature: { properties: ['transaction.id'] },
        timestamp: 123,
      } as any),
      false
    );

    // 7. missing timestamp
    assert.strictEqual(
      wompi.verifyWebhookSignature({
        signature: { properties: ['transaction.id'], checksum: 'abc' },
      } as any),
      false
    );

    // 8. timestamp = 0 is a valid number, should not crash
    assert.strictEqual(
      wompi.verifyWebhookSignature({
        data: {},
        signature: { properties: [], checksum: 'invalid' },
        timestamp: 0,
      } as any),
      false
    );

    // 9. checksum with mismatched buffer length (length != 64)
    assert.strictEqual(
      wompi.verifyWebhookSignature({
        data: {},
        signature: { properties: [], checksum: 'short' },
        timestamp: 123,
      } as any),
      false
    );

    // 10. data is null or non-object
    assert.strictEqual(
      wompi.verifyWebhookSignature({
        data: null,
        signature: { properties: ['transaction.id'], checksum: 'abc' },
        timestamp: 123,
      } as any),
      false
    );

    // 11. properties path points to non-existent nested keys
    const eventMissingNested = {
      event: 'test',
      data: { transaction: {} },
      signature: {
        properties: ['transaction.does_not_exist', 'completely.missing.path'],
        checksum: 'abc',
      },
      timestamp: 1234567,
      environment: 'test' as const,
    };
    assert.strictEqual(wompi.verifyWebhookSignature(eventMissingNested as any), false);
  });

  test('SUITE 3', 'resilience against adversarial prototype pollution paths', () => {
    const maliciousEvent = {
      event: 'test',
      data: { transaction: { id: 'test' } },
      signature: {
        properties: ['__proto__.polluted', 'constructor.prototype.evil', 'toString'],
        checksum: 'invalid',
      },
      timestamp: 123,
      environment: 'test' as const,
    };
    // Must return false cleanly without polluting Object prototype or throwing
    assert.strictEqual(wompi.verifyWebhookSignature(maliciousEvent as any), false);
    assert.strictEqual((Object.prototype as any).polluted, undefined);
  });

  // =========================================================================
  // SUITE 4: DONATION SERVICE WEBHOOK IDEMPOTENCY CONTRACT
  // =========================================================================
  console.log('\n--- SUITE 4: DonationService Idempotency Contract ---');

  // Test Harness: Create Mock DB with in-memory persistence and call spy
  function createMockDb(initialDonation: any, initialInitiative?: any) {
    let donationRecord = { ...initialDonation };
    let initiativeRecord = initialInitiative ? { ...initialInitiative } : null;
    let certificates: any[] = initialDonation.certificates ? [...initialDonation.certificates] : [];

    const callCounts = {
      findUniqueDonation: 0,
      updateDonation: 0,
      createCertificate: 0,
      updateInitiative: 0,
      transactionExecuted: 0,
    };

    const mockTx = {
      donation: {
        update: async (args: any) => {
          callCounts.updateDonation++;
          donationRecord = {
            ...donationRecord,
            ...args.data,
            id_transaccion_pasarela: args.data.id_transaccion_pasarela,
            medio_pago: args.data.medio_pago,
            estado_transaccion: args.data.estado_transaccion,
          };
          return {
            ...donationRecord,
            donante: donationRecord.donante ?? null,
            iniciativa: initiativeRecord,
            certificates,
          };
        },
      },
      fundraisingInitiative: {
        findUnique: async () => initiativeRecord,
        update: async (args: any) => {
          callCounts.updateInitiative++;
          if (initiativeRecord && args.data.monto_recaudado?.increment) {
            initiativeRecord.monto_recaudado += args.data.monto_recaudado.increment;
          }
          return initiativeRecord;
        },
      },
      donationCertificate: {
        create: async (args: any) => {
          callCounts.createCertificate++;
          const cert = {
            id: `cert_${Date.now()}_${Math.random()}`,
            ...args.data,
          };
          certificates.push(cert);
          return cert;
        },
      },
    };

    const mockPrisma: any = {
      donation: {
        findUnique: async (args: any) => {
          callCounts.findUniqueDonation++;
          if (donationRecord.referencia === args.where.referencia) {
            return {
              ...donationRecord,
              certificates,
            };
          }
          return null;
        },
      },
      fundraisingInitiative: {
        findUnique: async () => initiativeRecord,
      },
      $transaction: async (callback: any) => {
        callCounts.transactionExecuted++;
        return callback(mockTx);
      },
    };

    return {
      prisma: mockPrisma,
      getDonation: () => donationRecord,
      getInitiative: () => initiativeRecord,
      getCertificates: () => certificates,
      getCallCounts: () => callCounts,
    };
  }

  await test('SUITE 4', 'idempotency: already APROBADA transaction skips without re-executing transactions', async () => {
    const existingApprovedDonation = {
      id: 'don_approved_100',
      referencia: 'ASISCO-MON-ALREADY-APPROVED',
      estado_transaccion: EstadoTransaccion.APROBADA,
      monto: 50000,
      donante_id: 'donor_1',
      iniciativa_id: 'init_1',
      certificates: [{ id: 'cert_existing', numero_consecutivo: 'CERT-EXISTING-001' }],
    };

    const mockHarness = createMockDb(existingApprovedDonation, { id: 'init_1', monto_recaudado: 50000 });
    const service = new DonationService(mockHarness.prisma, wompi);

    const webhookEvent = createMockWompiWebhook(
      existingApprovedDonation.referencia,
      5000000,
      'APPROVED',
      TEST_EVENTS_SECRET
    );

    const result = await service.processWompiWebhook(webhookEvent);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.processed, false);
    assert.strictEqual(result.idempotentSkip, true);
    assert.strictEqual(result.status, EstadoTransaccion.APROBADA);
    assert.match(result.message, /already in terminal state/);
    assert.strictEqual(result.certificate?.id, 'cert_existing');

    // CRITICAL EMPIRICAL CHECKS: Zero DB mutations!
    const counts = mockHarness.getCallCounts();
    assert.strictEqual(counts.transactionExecuted, 0, 'Must NOT open transaction on idempotent skip');
    assert.strictEqual(counts.updateDonation, 0, 'Must NOT update donation record on idempotent skip');
    assert.strictEqual(counts.createCertificate, 0, 'Must NOT create duplicate certificate');
    assert.strictEqual(counts.updateInitiative, 0, 'Must NOT double-count initiative funds');
  });

  await test('SUITE 4', 'idempotency: already RECHAZADA transaction skips without re-executing transactions', async () => {
    const existingDeclinedDonation = {
      id: 'don_declined_100',
      referencia: 'ASISCO-MON-ALREADY-DECLINED',
      estado_transaccion: EstadoTransaccion.RECHAZADA,
      monto: 30000,
      donante_id: 'donor_2',
      iniciativa_id: null,
      certificates: [],
    };

    const mockHarness = createMockDb(existingDeclinedDonation);
    const service = new DonationService(mockHarness.prisma, wompi);

    const webhookEvent = createMockWompiWebhook(
      existingDeclinedDonation.referencia,
      3000000,
      'DECLINED',
      TEST_EVENTS_SECRET
    );

    const result = await service.processWompiWebhook(webhookEvent);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.processed, false);
    assert.strictEqual(result.idempotentSkip, true);
    assert.strictEqual(result.status, EstadoTransaccion.RECHAZADA);

    const counts = mockHarness.getCallCounts();
    assert.strictEqual(counts.transactionExecuted, 0);
    assert.strictEqual(counts.updateDonation, 0);
  });

  await test('SUITE 4', 'idempotency: already ANULADA transaction skips without re-executing transactions', async () => {
    const existingVoidedDonation = {
      id: 'don_voided_100',
      referencia: 'ASISCO-MON-ALREADY-VOIDED',
      estado_transaccion: EstadoTransaccion.ANULADA,
      monto: 20000,
      donante_id: 'donor_3',
      iniciativa_id: null,
      certificates: [],
    };

    const mockHarness = createMockDb(existingVoidedDonation);
    const service = new DonationService(mockHarness.prisma, wompi);

    const webhookEvent = createMockWompiWebhook(
      existingVoidedDonation.referencia,
      2000000,
      'VOIDED',
      TEST_EVENTS_SECRET
    );

    const result = await service.processWompiWebhook(webhookEvent);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.processed, false);
    assert.strictEqual(result.idempotentSkip, true);
    assert.strictEqual(result.status, EstadoTransaccion.ANULADA);

    const counts = mockHarness.getCallCounts();
    assert.strictEqual(counts.transactionExecuted, 0);
  });

  await test('SUITE 4', 'transition from PENDIENTE to APROBADA then immediate duplicate delivery', async () => {
    const pendingDonation = {
      id: 'don_pending_200',
      referencia: 'ASISCO-MON-TRANSITION-001',
      estado_transaccion: EstadoTransaccion.PENDIENTE,
      monto: 100000,
      donante_id: 'donor_4',
      iniciativa_id: 'init_2',
      certificates: [],
    };

    const mockHarness = createMockDb(pendingDonation, { id: 'init_2', monto_recaudado: 400000 });
    const service = new DonationService(mockHarness.prisma, wompi);

    const webhookEvent = createMockWompiWebhook(
      pendingDonation.referencia,
      10000000,
      'APPROVED',
      TEST_EVENTS_SECRET
    );

    // --- FIRST DELIVERY ---
    const firstResult = await service.processWompiWebhook(webhookEvent);
    assert.strictEqual(firstResult.success, true);
    assert.strictEqual(firstResult.processed, true);
    assert.strictEqual(firstResult.status, EstadoTransaccion.APROBADA);
    assert.strictEqual(firstResult.certificateIssued, true);
    assert.ok(firstResult.certificate);
    assert.match(firstResult.certificate.numero_consecutivo, /^CERT-\d+-[0-9A-F]+$/);

    // Verify DB mutations occurred
    assert.strictEqual(mockHarness.getDonation().estado_transaccion, EstadoTransaccion.APROBADA);
    assert.strictEqual(mockHarness.getInitiative().monto_recaudado, 500000); // 400k + 100k
    assert.strictEqual(mockHarness.getCertificates().length, 1);

    const countsAfterFirst = { ...mockHarness.getCallCounts() };
    assert.strictEqual(countsAfterFirst.transactionExecuted, 1);
    assert.strictEqual(countsAfterFirst.createCertificate, 1);
    assert.strictEqual(countsAfterFirst.updateInitiative, 1);

    // --- SECOND DELIVERY (DUPLICATE WEBHOOK RETRY) ---
    const duplicateResult = await service.processWompiWebhook(webhookEvent);
    assert.strictEqual(duplicateResult.success, true);
    assert.strictEqual(duplicateResult.processed, false);
    assert.strictEqual(duplicateResult.idempotentSkip, true);
    assert.strictEqual(duplicateResult.status, EstadoTransaccion.APROBADA);

    // Verify NO additional mutations occurred
    const countsAfterSecond = mockHarness.getCallCounts();
    assert.strictEqual(countsAfterSecond.transactionExecuted, 1, 'Transaction count must NOT increase');
    assert.strictEqual(countsAfterSecond.createCertificate, 1, 'Certificate count must NOT increase');
    assert.strictEqual(countsAfterSecond.updateInitiative, 1, 'Initiative update count must NOT increase');
    assert.strictEqual(mockHarness.getInitiative().monto_recaudado, 500000, 'Funds must remain 500,000');
    assert.strictEqual(mockHarness.getCertificates().length, 1, 'Must still have exactly 1 certificate');
  });

  await test('SUITE 4', 'transition from PENDIENTE to RECHAZADA produces no certificate or initiative increment', async () => {
    const pendingDonation = {
      id: 'don_pending_300',
      referencia: 'ASISCO-MON-DECLINED-001',
      estado_transaccion: EstadoTransaccion.PENDIENTE,
      monto: 70000,
      donante_id: 'donor_5',
      iniciativa_id: 'init_3',
      certificates: [],
    };

    const mockHarness = createMockDb(pendingDonation, { id: 'init_3', monto_recaudado: 100000 });
    const service = new DonationService(mockHarness.prisma, wompi);

    const webhookEvent = createMockWompiWebhook(
      pendingDonation.referencia,
      7000000,
      'DECLINED',
      TEST_EVENTS_SECRET
    );

    const result = await service.processWompiWebhook(webhookEvent);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.processed, true);
    assert.strictEqual(result.status, EstadoTransaccion.RECHAZADA);
    assert.strictEqual(result.certificateIssued, false);
    assert.strictEqual(result.certificate, null);

    assert.strictEqual(mockHarness.getDonation().estado_transaccion, EstadoTransaccion.RECHAZADA);
    assert.strictEqual(mockHarness.getInitiative().monto_recaudado, 100000); // Unchanged
    assert.strictEqual(mockHarness.getCertificates().length, 0); // No certificate
  });

  await test('SUITE 4', 'gateway PENDING status is acknowledged without modifying donation state', async () => {
    const pendingDonation = {
      id: 'don_pending_400',
      referencia: 'ASISCO-MON-STILL-PENDING',
      estado_transaccion: EstadoTransaccion.PENDIENTE,
      monto: 25000,
      donante_id: 'donor_6',
      certificates: [],
    };

    const mockHarness = createMockDb(pendingDonation);
    const service = new DonationService(mockHarness.prisma, wompi);

    const webhookEvent = createMockWompiWebhook(
      pendingDonation.referencia,
      2500000,
      'PENDING',
      TEST_EVENTS_SECRET
    );

    const result = await service.processWompiWebhook(webhookEvent);
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.processed, false);
    assert.strictEqual(result.status, EstadoTransaccion.PENDIENTE);

    const counts = mockHarness.getCallCounts();
    assert.strictEqual(counts.transactionExecuted, 0);
  });

  await test('SUITE 4', 'throws BadRequestError if webhook missing transaction or reference', async () => {
    const mockHarness = createMockDb({});
    const service = new DonationService(mockHarness.prisma, wompi);

    await assert.rejects(
      async () => service.processWompiWebhook({} as any),
      (err: any) => err instanceof BadRequestError && err.statusCode === 400
    );

    await assert.rejects(
      async () => service.processWompiWebhook({ data: { transaction: {} } } as any),
      (err: any) => err instanceof BadRequestError && err.statusCode === 400
    );
  });

  await test('SUITE 4', 'throws NotFoundError if donation reference does not exist in database', async () => {
    const mockHarness = createMockDb({ referencia: 'EXISTS' });
    const service = new DonationService(mockHarness.prisma, wompi);

    const webhookEvent = createMockWompiWebhook('DOES-NOT-EXIST', 5000000, 'APPROVED', TEST_EVENTS_SECRET);

    await assert.rejects(
      async () => service.processWompiWebhook(webhookEvent),
      (err: any) => err instanceof NotFoundError && err.statusCode === 404
    );
  });

  // =========================================================================
  // SUITE 5: ADVERSARIAL STRESS TESTING (CONCURRENCY & PERFORMANCE)
  // =========================================================================
  console.log('\n--- SUITE 5: Adversarial Concurrency & Stress Harness ---');

  await test('SUITE 5', 'high-throughput signature verification (10,000 operations)', () => {
    const start = performance.now();
    const event = createMockWompiWebhook('ASISCO-BENCHMARK-001', 5000000, 'APPROVED', TEST_EVENTS_SECRET);

    for (let i = 0; i < 10000; i++) {
      const ok = wompi.verifyWebhookSignature(event);
      if (!ok) throw new Error('Verification failed in benchmark');
    }

    const durationMs = performance.now() - start;
    console.log(`    [BENCHMARK] 10,000 HMAC/SHA256 verifications completed in ${durationMs.toFixed(2)}ms (${(10000 / (durationMs / 1000)).toFixed(0)} ops/sec)`);
    assert.ok(durationMs < 5000, 'Throughput must easily exceed 2,000 ops/sec');
  });

  await test('SUITE 5', '50 concurrent identical webhook deliveries serialize safely without duplicate side-effects', async () => {
    const pendingDonation = {
      id: 'don_concurrent_500',
      referencia: 'ASISCO-MON-CONCURRENT-500',
      estado_transaccion: EstadoTransaccion.PENDIENTE,
      monto: 50000,
      donante_id: 'donor_concurrent',
      iniciativa_id: 'init_concurrent',
      certificates: [],
    };

    const mockHarness = createMockDb(pendingDonation, { id: 'init_concurrent', monto_recaudado: 0 });
    const service = new DonationService(mockHarness.prisma, wompi);

    const webhookEvent = createMockWompiWebhook(
      pendingDonation.referencia,
      5000000,
      'APPROVED',
      TEST_EVENTS_SECRET
    );

    // Dispatch 50 concurrent requests
    const promises = Array.from({ length: 50 }, () => service.processWompiWebhook(webhookEvent));
    const results = await Promise.all(promises);

    // All must succeed
    for (const r of results) {
      assert.strictEqual(r.success, true);
    }

    // Exactly 1 should have transitioned and issued certificate, or subsequent ones skipped
    const processedCount = results.filter((r) => r.processed).length;
    const skippedCount = results.filter((r) => r.idempotentSkip).length;

    console.log(`    [CONCURRENCY] 50 requests dispatched: ${processedCount} processed, ${skippedCount} skipped`);
    assert.ok(processedCount >= 1, 'At least 1 must process');
    assert.strictEqual(processedCount + skippedCount, 50, 'Total processed + skipped must equal 50');
    assert.strictEqual(mockHarness.getCertificates().length, 1, 'Exactly one certificate must ever be created');
  });

  // =========================================================================
  // SUMMARY REPORT
  // =========================================================================
  console.log('\n===============================================================');
  console.log(`RESULTS: Total: ${totalTests} | Passed: ${passedTests} | Failed: ${failedTests}`);
  console.log('===============================================================');

  if (failedTests > 0) {
    console.error('\nFailures summary:');
    for (const f of failures) {
      console.error(`- [${f.suite}] ${f.name}: ${f.error}`);
    }
    process.exit(1);
  } else {
    console.log('\nALL EMPIRICAL TESTS PASSED PERFECTLY!');
    process.exit(0);
  }
}

runAll().catch((err) => {
  console.error('Fatal runner error:', err);
  process.exit(1);
});
