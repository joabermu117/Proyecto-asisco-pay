/**
 * Tier 2: Boundary & Corner Cases
 * Tests input sanitization, domain constraint boundaries, error mapping, and security guards.
 */
import type { TestCase, TestContext } from './types.js';
import { HttpClient, assert, assertEqual } from './client.js';
import { generateDonor, generateMonetaryDonation, generateInKindDonation, generateSponsorship } from './fixtures.js';
import { createSignedWebhookEvent } from './crypto.js';

export const tier2Tests: TestCase[] = [
  {
    id: 'T2.1',
    tier: 2,
    name: 'Empty JSON body to POST /api/donations returns 400 Bad Request',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/donations', {});
      assertEqual(res.status, 400, 'Empty body must be rejected with HTTP 400');
    },
  },
  {
    id: 'T2.2',
    tier: 2,
    name: 'Missing donor object returns 400 Bad Request',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = {
        tipo: 'MONETARIA',
        monto: 50000,
        habeas_data: true,
        requiere_certificado: false,
      };
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Missing donor object must return 400');
    },
  },
  {
    id: 'T2.3',
    tier: 2,
    name: 'Missing mandatory donor fields (empty name / email) returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation(
        {},
        { nombre_razon_social: '', correo: '' }
      );
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Empty donor name/email must return 400');
    },
  },
  {
    id: 'T2.4',
    tier: 2,
    name: 'Invalid document type (PASAPORTE_INVALIDO) returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation(
        {},
        { tipo_documento: 'PASAPORTE_INVALIDO' as any }
      );
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Invalid document type must return 400');
    },
  },
  {
    id: 'T2.5',
    tier: 2,
    name: 'Invalid email syntax returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation(
        {},
        { correo: 'correo_invalido_sin_arroba.com' }
      );
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Invalid email format must return 400');
    },
  },
  {
    id: 'T2.6',
    tier: 2,
    name: 'Monetary donation with zero amount (monto: 0) returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation({ monto: 0 });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Zero amount must be rejected with HTTP 400');
    },
  },
  {
    id: 'T2.7',
    tier: 2,
    name: 'Monetary donation with negative amount (monto: -50000) returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation({ monto: -50000 });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Negative amount must be rejected with HTTP 400');
    },
  },
  {
    id: 'T2.8',
    tier: 2,
    name: 'In-kind donation with monetary amount specified is rejected or cleared',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation({ monto: 80000 as any });
      const res = await client.post('/api/donations', payload);
      // Either rejected with 400 or accepted with monto forced to null
      assert(
        res.status === 400 || res.status === 201,
        'In-kind with amount must either return 400 or 201 with forced null'
      );
      if (res.status === 201) {
        const body = res.body?.data?.donation || res.body?.data || res.body;
        assert(body.monto === null || body.monto === undefined, 'Monto must not be preserved for in-kind');
      }
    },
  },
  {
    id: 'T2.9',
    tier: 2,
    name: 'In-kind donation with empty or whitespace description returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation({ descripcion_especie: '     ' });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Empty description must return 400');
    },
  },
  {
    id: 'T2.10',
    tier: 2,
    name: 'In-kind donation with description < 5 characters returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation({ descripcion_especie: 'ropa' });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Short description (< 5 chars) must return 400');
    },
  },
  {
    id: 'T2.11',
    tier: 2,
    name: 'Missing or false Habeas Data authorization (habeas_data: false) returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateMonetaryDonation({ habeas_data: false });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 400, 'Missing Habeas Data consent must return 400');
    },
  },
  {
    id: 'T2.12',
    tier: 2,
    name: 'Sponsorship with invalid billing day (dia_cobro: 32 or 0) returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateSponsorship({ dia_cobro: 32 });
      const res = await client.post('/api/sponsorships', payload);
      assertEqual(res.status, 400, 'Invalid billing day must return 400');
    },
  },
  {
    id: 'T2.13',
    tier: 2,
    name: 'Sponsorship with zero or negative monthly quota returns 400',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateSponsorship({ cuota_mensual: 0 });
      const res = await client.post('/api/sponsorships', payload);
      assertEqual(res.status, 400, 'Zero monthly quota must return 400');
    },
  },
  {
    id: 'T2.14',
    tier: 2,
    name: 'Wompi webhook with forged/tampered checksum is rejected (401 or error)',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const forgedEvent = createSignedWebhookEvent(
        {
          id: `trans_forged_${Date.now()}`,
          reference: 'ASISCO-MON-NONEXISTENT',
          amount_in_cents: 99999900,
          status: 'APPROVED',
        },
        ctx.wompiEventsSecret
      );
      // Tamper checksum
      forgedEvent.signature!.checksum = '0000000000000000000000000000000000000000000000000000000000000000';

      const res = await client.post('/api/webhooks/wompi', forgedEvent);
      assert(
        res.status === 401 || res.status === 400,
        `Forged webhook checksum must be rejected with 401 or 400 (received: ${res.status})`
      );
    },
  },
  {
    id: 'T2.15',
    tier: 2,
    name: 'Wompi webhook with non-existent donation reference is handled safely',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const event = createSignedWebhookEvent(
        {
          id: `trans_unknown_${Date.now()}`,
          reference: `ASISCO-NONEXISTENT-${Date.now()}`,
          amount_in_cents: 5000000,
          status: 'APPROVED',
        },
        ctx.wompiEventsSecret
      );
      const res = await client.post('/api/webhooks/wompi', event);
      // Spec: 200 OK with ignored/not found reason or 404 (never 500)
      assert(
        res.status === 200 || res.status === 404,
        `Unknown reference must be safely acknowledged or return 404 without crashing (received: ${res.status})`
      );
    },
  },
  {
    id: 'T2.16',
    tier: 2,
    name: 'Request to non-existent route returns 404 Not Found',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/unknown-endpoint-for-e2e-testing');
      assertEqual(res.status, 404, 'Unknown endpoint must return 404');
    },
  },
];
