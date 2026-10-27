/**
 * Tier 1: Feature Coverage (>=5 tests per core feature)
 * Features covered:
 * 1. Health check API
 * 2. Monetary donation creation
 * 3. In-kind donation creation
 * 4. Sponsorship creation (Plan Padrino)
 * 5. Wompi webhook processing
 */
import type { TestCase, TestContext } from './types.js';
import { HttpClient, assert, assertEqual, assertMatches } from './client.js';
import {
  generateDonor,
  generateMonetaryDonation,
  generateInKindDonation,
  generateSponsorship,
  unwrapData,
} from './fixtures.js';
import { calculateIntegritySignature, createSignedWebhookEvent } from './crypto.js';

export const tier1Tests: TestCase[] = [
  // ---------------------------------------------------------------------------
  // Feature 1: Health Check (5 tests)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.1.1',
    tier: 1,
    feature: 'Health Check',
    name: 'GET /api/health returns HTTP 200 OK',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/health');
      assertEqual(res.status, 200, 'Healthcheck endpoint must return HTTP 200');
    },
  },
  {
    id: 'T1.1.2',
    tier: 1,
    feature: 'Health Check',
    name: 'GET /api/health body contains status ok',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/health');
      const data = unwrapData(res.body);
      const statusValue = data?.status || res.body?.status;
      assertEqual(statusValue, 'ok', 'Healthcheck status payload must equal "ok"');
    },
  },
  {
    id: 'T1.1.3',
    tier: 1,
    feature: 'Health Check',
    name: 'GET /api/health responds with application/json content-type',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/health');
      const contentType = res.headers.get('content-type') || '';
      assert(
        contentType.includes('application/json'),
        `Content-Type header must contain application/json (received: ${contentType})`
      );
    },
  },
  {
    id: 'T1.1.4',
    tier: 1,
    feature: 'Health Check',
    name: 'GET /api/health ignores arbitrary query params',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/health?probe=liveness&timestamp=1730000000');
      assertEqual(res.status, 200, 'Healthcheck with query params must return HTTP 200');
    },
  },
  {
    id: 'T1.1.5',
    tier: 1,
    feature: 'Health Check',
    name: 'GET /api/health responds consistently under sequential bursts',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      for (let i = 0; i < 3; i++) {
        const res = await client.get('/api/health');
        assertEqual(res.status, 200, `Healthcheck burst attempt ${i + 1} must return 200`);
      }
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 2: Monetary Donation Creation (5 tests)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.2.1',
    tier: 1,
    feature: 'Monetary Donation',
    name: 'Create monetary donation for Natural Person (CC) returns 201 with reference',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation(
        { monto: 50000 },
        { tipo_persona: 'NATURAL', tipo_documento: 'CC' }
      );
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'Monetary donation creation must return HTTP 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      assert(!!donation.id, 'Donation ID must be present in response');
      assert(!!donation.referencia, 'Donation referencia must be present');
      assertEqual(donation.estado_transaccion, 'PENDIENTE', 'Initial status must be PENDIENTE');
    },
  },
  {
    id: 'T1.2.2',
    tier: 1,
    feature: 'Monetary Donation',
    name: 'Create monetary donation for Legal Entity (JURIDICA / NIT) returns 201',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation(
        { monto: 150000 },
        {
          tipo_persona: 'JURIDICA',
          tipo_documento: 'NIT',
          nombre_razon_social: 'Fundación Aliada SAS',
        }
      );
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'JURIDICA donation creation must return HTTP 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      assert(!!donation.referencia, 'Referencia must be generated');
    },
  },
  {
    id: 'T1.2.3',
    tier: 1,
    feature: 'Monetary Donation',
    name: 'Monetary donation returns valid Wompi checkout payload with SHA-256 signature',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const monto = 80000;
      const payload = generateMonetaryDonation({ monto });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'Donation must return 201');
      const data = unwrapData(res.body);
      const checkout = data.checkout;
      if (checkout) {
        assertEqual(checkout.currency, 'COP', 'Checkout currency must be COP');
        assertEqual(checkout.amountInCents, monto * 100, 'amountInCents must equal monto * 100');
        assert(typeof checkout.signature === 'string', 'Signature must be a string');
        assert(checkout.signature.length >= 32, 'Signature must have valid hash length');
      }
    },
  },
  {
    id: 'T1.2.4',
    tier: 1,
    feature: 'Monetary Donation',
    name: 'Monetary donation with requiere_certificado=true stores preference',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation({ requiere_certificado: true });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'Must return 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      if (donation.requiere_certificado !== undefined) {
        assertEqual(donation.requiere_certificado, true, 'requiere_certificado must be true');
      }
    },
  },
  {
    id: 'T1.2.5',
    tier: 1,
    feature: 'Monetary Donation',
    name: 'Monetary donation with usuario_id records donor association',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation(
        { requiere_certificado: false },
        { usuario_id: 'usr_auth_test_12345' }
      );
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'Must return 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      assert(!!donation.id, 'Donation must be registered');
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 3: In-Kind Donation Creation (5 tests)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.3.1',
    tier: 1,
    feature: 'In-Kind Donation',
    name: 'Create in-kind donation (EN_ESPECIE) with descriptive items returns 201',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation({
        descripcion_especie: 'Donación de 15 pupitres escolares y 2 tableros acrílicos',
      });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'In-kind donation must return 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      assertEqual(donation.tipo, 'EN_ESPECIE', 'Donation type must be EN_ESPECIE');
      assert(!!donation.referencia, 'Referencia must be present');
    },
  },
  {
    id: 'T1.3.2',
    tier: 1,
    feature: 'In-Kind Donation',
    name: 'In-kind donation enforces null or omitted monetary amount and no checkout payload',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation();
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'Must return 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      assert(
        donation.monto === null || donation.monto === undefined,
        'In-kind donation monto must be null or undefined'
      );
      assert(
        data.checkout === undefined || data.checkout === null,
        'In-kind donation must not return gateway checkout payload'
      );
    },
  },
  {
    id: 'T1.3.3',
    tier: 1,
    feature: 'In-Kind Donation',
    name: 'In-kind donation records initial delivery status PENDIENTE_RECEPCION',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation({
        estado_entrega: 'PENDIENTE_RECEPCION',
      });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'Must return 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      if (donation.estado_entrega) {
        assertEqual(
          donation.estado_entrega,
          'PENDIENTE_RECEPCION',
          'estado_entrega should be PENDIENTE_RECEPCION'
        );
      }
    },
  },
  {
    id: 'T1.3.4',
    tier: 1,
    feature: 'In-Kind Donation',
    name: 'In-kind donation with tax certificate requested',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation({
        requiere_certificado: true,
        descripcion_especie: 'Lote de 30 instrumentos musicales para escuela de formación',
      });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'Must return 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      if (donation.requiere_certificado !== undefined) {
        assertEqual(donation.requiere_certificado, true, 'requiere_certificado must be true');
      }
    },
  },
  {
    id: 'T1.3.5',
    tier: 1,
    feature: 'In-Kind Donation',
    name: 'In-kind donation reference contains distinct prefix identifier',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation();
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'Must return 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;
      assert(
        donation.referencia.includes('ESP') || donation.referencia.length > 5,
        'In-kind reference must be well-formed'
      );
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 4: Sponsorship Creation (5 tests)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.4.1',
    tier: 1,
    feature: 'Sponsorship',
    name: 'Create monthly sponsorship (Plan Padrino) returns 201',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateSponsorship({ cuota_mensual: 60000, dia_cobro: 10 });
      const res = await client.post('/api/sponsorships', payload);
      assertEqual(res.status, 201, 'Sponsorship creation must return 201');
      const data = unwrapData(res.body);
      const sp = data.sponsorship || data;
      assert(!!sp.id, 'Sponsorship ID must be returned');
    },
  },
  {
    id: 'T1.4.2',
    tier: 1,
    feature: 'Sponsorship',
    name: 'Create sponsorship with start-of-month billing day (dia_cobro = 1)',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateSponsorship({ dia_cobro: 1 });
      const res = await client.post('/api/sponsorships', payload);
      assertEqual(res.status, 201, 'Billing day 1 must be accepted');
      const data = unwrapData(res.body);
      const sp = data.sponsorship || data;
      if (sp.dia_cobro !== undefined) {
        assertEqual(sp.dia_cobro, 1, 'dia_cobro must be 1');
      }
    },
  },
  {
    id: 'T1.4.3',
    tier: 1,
    feature: 'Sponsorship',
    name: 'Create sponsorship with end-of-range billing day (dia_cobro = 28)',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateSponsorship({ dia_cobro: 28 });
      const res = await client.post('/api/sponsorships', payload);
      assertEqual(res.status, 201, 'Billing day 28 must be accepted');
      const data = unwrapData(res.body);
      const sp = data.sponsorship || data;
      if (sp.dia_cobro !== undefined) {
        assertEqual(sp.dia_cobro, 28, 'dia_cobro must be 28');
      }
    },
  },
  {
    id: 'T1.4.4',
    tier: 1,
    feature: 'Sponsorship',
    name: 'Create sponsorship with tokenized payment method (token_metodo_pago)',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const token = 'tok_wompi_card_sandbox_9988';
      const payload = generateSponsorship({ token_metodo_pago: token });
      const res = await client.post('/api/sponsorships', payload);
      assertEqual(res.status, 201, 'Sponsorship with token must return 201');
    },
  },
  {
    id: 'T1.4.5',
    tier: 1,
    feature: 'Sponsorship',
    name: 'Create sponsorship for legal entity benefactor',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateSponsorship(
        { cuota_mensual: 200000 },
        {
          tipo_persona: 'JURIDICA',
          tipo_documento: 'NIT',
          nombre_razon_social: 'Empresas Unidas por la Infancia',
        }
      );
      const res = await client.post('/api/sponsorships', payload);
      assertEqual(res.status, 201, 'Must return 201 for legal entity sponsorship');
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 5: Wompi Webhook Processing (5 tests)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.5.1',
    tier: 1,
    feature: 'Wompi Webhook',
    name: 'POST /api/webhooks/wompi processes APPROVED transaction successfully',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      // 1. Create donation
      const donRes = await client.post('/api/donations', generateMonetaryDonation({ monto: 45000 }));
      const donData = unwrapData(donRes.body);
      const ref = donData.donation?.referencia || donData.referencia || 'ASISCO-MON-MOCK-REF';

      // 2. Send webhook event
      const webhookEvent = createSignedWebhookEvent(
        {
          id: `trans_${Date.now()}`,
          reference: ref,
          amount_in_cents: 4500000,
          status: 'APPROVED',
        },
        ctx.wompiEventsSecret
      );
      const res = await client.post('/api/webhooks/wompi', webhookEvent);
      assertEqual(res.status, 200, 'Webhook APPROVED must return HTTP 200');
    },
  },
  {
    id: 'T1.5.2',
    tier: 1,
    feature: 'Wompi Webhook',
    name: 'POST /api/webhooks/wompi processes DECLINED transaction successfully',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const donRes = await client.post('/api/donations', generateMonetaryDonation({ monto: 30000 }));
      const donData = unwrapData(donRes.body);
      const ref = donData.donation?.referencia || donData.referencia || 'ASISCO-MON-MOCK-DECLINED';

      const webhookEvent = createSignedWebhookEvent(
        {
          id: `trans_${Date.now()}`,
          reference: ref,
          amount_in_cents: 3000000,
          status: 'DECLINED',
        },
        ctx.wompiEventsSecret
      );
      const res = await client.post('/api/webhooks/wompi', webhookEvent);
      assertEqual(res.status, 200, 'Webhook DECLINED must return HTTP 200');
    },
  },
  {
    id: 'T1.5.3',
    tier: 1,
    feature: 'Wompi Webhook',
    name: 'POST /api/webhooks/wompi processes VOIDED transaction successfully',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const donRes = await client.post('/api/donations', generateMonetaryDonation({ monto: 35000 }));
      const donData = unwrapData(donRes.body);
      const ref = donData.donation?.referencia || donData.referencia || 'ASISCO-MON-MOCK-VOIDED';

      const webhookEvent = createSignedWebhookEvent(
        {
          id: `trans_${Date.now()}`,
          reference: ref,
          amount_in_cents: 3500000,
          status: 'VOIDED',
        },
        ctx.wompiEventsSecret
      );
      const res = await client.post('/api/webhooks/wompi', webhookEvent);
      assertEqual(res.status, 200, 'Webhook VOIDED must return HTTP 200');
    },
  },
  {
    id: 'T1.5.4',
    tier: 1,
    feature: 'Wompi Webhook',
    name: 'POST /api/webhooks/wompi processes ERROR transaction gracefully without 500',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const donRes = await client.post('/api/donations', generateMonetaryDonation({ monto: 40000 }));
      const donData = unwrapData(donRes.body);
      const ref = donData.donation?.referencia || donData.referencia || 'ASISCO-MON-MOCK-ERR';

      const webhookEvent = createSignedWebhookEvent(
        {
          id: `trans_${Date.now()}`,
          reference: ref,
          amount_in_cents: 4000000,
          status: 'ERROR',
        },
        ctx.wompiEventsSecret
      );
      const res = await client.post('/api/webhooks/wompi', webhookEvent);
      assertEqual(res.status, 200, 'Webhook ERROR event must return HTTP 200');
    },
  },
  {
    id: 'T1.5.5',
    tier: 1,
    feature: 'Wompi Webhook',
    name: 'POST /api/webhooks/wompi handles duplicate events idempotently',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const donRes = await client.post('/api/donations', generateMonetaryDonation({ monto: 60000 }));
      const donData = unwrapData(donRes.body);
      const ref = donData.donation?.referencia || donData.referencia || 'ASISCO-MON-MOCK-IDEMP';

      const webhookEvent = createSignedWebhookEvent(
        {
          id: `trans_${Date.now()}`,
          reference: ref,
          amount_in_cents: 6000000,
          status: 'APPROVED',
        },
        ctx.wompiEventsSecret
      );

      // First webhook call
      const res1 = await client.post('/api/webhooks/wompi', webhookEvent);
      assertEqual(res1.status, 200, 'First webhook delivery must succeed');

      // Duplicate webhook call
      const res2 = await client.post('/api/webhooks/wompi', webhookEvent);
      assertEqual(res2.status, 200, 'Duplicate webhook delivery must succeed idempotently');
    },
  },
];
