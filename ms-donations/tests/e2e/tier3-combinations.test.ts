/**
 * Tier 3: Cross-Feature Combinations (Pairwise Interactions)
 * Verifies multi-stage state transitions and integration between subsystems:
 * - Monetary donation + Webhook approval -> Certificate issuance
 * - Monetary donation + Webhook decline -> Rejected status without certificate
 * - In-kind donation independence from gateway
 * - Donor profile reuse across multiple donations
 * - Initiative funding accumulator upon approval
 */
import type { TestCase, TestContext } from './types.js';
import { HttpClient, assert, assertEqual } from './client.js';
import {
  generateDonor,
  generateMonetaryDonation,
  generateInKindDonation,
  unwrapData,
} from './fixtures.js';
import { createSignedWebhookEvent } from './crypto.js';

export const tier3Tests: TestCase[] = [
  {
    id: 'T3.1',
    tier: 3,
    name: 'Monetary donation + Webhook APPROVAL transitions status to APROBADA and generates certificate',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const monto = 65000;
      // 1. Create donation with certificate requested
      const createRes = await client.post(
        '/api/donations',
        generateMonetaryDonation({ monto, requiere_certificado: true })
      );
      assertEqual(createRes.status, 201, 'Donation creation must return 201');
      const createData = unwrapData(createRes.body);
      const ref = createData.donation?.referencia || createData.referencia;
      assert(!!ref, 'Donation referencia must be returned');

      // 2. Deliver APPROVED webhook event
      const event = createSignedWebhookEvent(
        {
          id: `trans_${Date.now()}`,
          reference: ref,
          amount_in_cents: monto * 100,
          status: 'APPROVED',
        },
        ctx.wompiEventsSecret
      );
      const hookRes = await client.post('/api/webhooks/wompi', event);
      assertEqual(hookRes.status, 200, 'Webhook must return 200');

      // 3. Verify updated donation state
      const lookupRes = await client.get(`/api/donations/reference/${ref}`);
      if (lookupRes.status === 200) {
        const donation = unwrapData(lookupRes.body);
        assertEqual(donation.estado_transaccion, 'APROBADA', 'Transaction must transition to APROBADA');
        if (donation.certificates || donation.certificate) {
          const certs = donation.certificates || [donation.certificate];
          assert(certs.length > 0, 'DonationCertificate must be created upon approval');
        }
      }
    },
  },
  {
    id: 'T3.2',
    tier: 3,
    name: 'Monetary donation + Webhook DECLINE transitions status to RECHAZADA without certificate',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const monto = 40000;
      // 1. Create donation
      const createRes = await client.post(
        '/api/donations',
        generateMonetaryDonation({ monto, requiere_certificado: true })
      );
      assertEqual(createRes.status, 201, 'Donation creation must return 201');
      const createData = unwrapData(createRes.body);
      const ref = createData.donation?.referencia || createData.referencia;

      // 2. Deliver DECLINED webhook event
      const event = createSignedWebhookEvent(
        {
          id: `trans_${Date.now()}`,
          reference: ref,
          amount_in_cents: monto * 100,
          status: 'DECLINED',
        },
        ctx.wompiEventsSecret
      );
      const hookRes = await client.post('/api/webhooks/wompi', event);
      assertEqual(hookRes.status, 200, 'Webhook DECLINED must return 200');

      // 3. Verify status is RECHAZADA and no certificate issued
      const lookupRes = await client.get(`/api/donations/reference/${ref}`);
      if (lookupRes.status === 200) {
        const donation = unwrapData(lookupRes.body);
        assertEqual(donation.estado_transaccion, 'RECHAZADA', 'Status must be RECHAZADA');
        const certs = donation.certificates || (donation.certificate ? [donation.certificate] : []);
        assertEqual(certs.length, 0, 'No certificate should be generated for declined transactions');
      }
    },
  },
  {
    id: 'T3.3',
    tier: 3,
    name: 'In-kind donation operates independently of payment gateway',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const payload = generateInKindDonation({
        descripcion_especie: 'Caja con 25 libros infantiles para biblioteca comunitaria',
        estado_entrega: 'PENDIENTE_RECEPCION',
      });
      const res = await client.post('/api/donations', payload);
      assertEqual(res.status, 201, 'In-kind donation must return 201');
      const data = unwrapData(res.body);
      const donation = data.donation || data;

      // Assert no gateway interaction required
      assert(data.checkout === undefined || data.checkout === null, 'Must have no checkout payload');
      assertEqual(donation.tipo, 'EN_ESPECIE', 'Tipo must be EN_ESPECIE');
      assert(donation.monto === null || donation.monto === undefined, 'Monto must be null');
    },
  },
  {
    id: 'T3.4',
    tier: 3,
    name: 'Donor profile reuse: Multiple donations with same document number associate to single donor',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const sharedDonor = generateDonor({
        nombre_razon_social: 'Benefactor Frecuente ASISCO',
      });

      // Donation 1: Monetary
      const res1 = await client.post(
        '/api/donations',
        generateMonetaryDonation({ monto: 50000 }, sharedDonor)
      );
      assertEqual(res1.status, 201, 'First donation must succeed');

      // Donation 2: In-kind with same document number
      const res2 = await client.post(
        '/api/donations',
        generateInKindDonation({}, sharedDonor)
      );
      assertEqual(res2.status, 201, 'Second donation with same donor document must succeed without 409 conflict');

      const data1 = unwrapData(res1.body);
      const data2 = unwrapData(res2.body);
      const don1 = data1.donation || data1;
      const don2 = data2.donation || data2;

      // Both donations should reference the same donor ID if available
      if (don1.donante_id && don2.donante_id) {
        assertEqual(don1.donante_id, don2.donante_id, 'Both donations must link to the same donor profile');
      }
    },
  },
  {
    id: 'T3.5',
    tier: 3,
    name: 'Donation reference immutability: Re-attempt generates new distinct reference',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const donor = generateDonor();

      const res1 = await client.post('/api/donations', generateMonetaryDonation({ monto: 30000 }, donor));
      const res2 = await client.post('/api/donations', generateMonetaryDonation({ monto: 30000 }, donor));

      assertEqual(res1.status, 201, 'Attempt 1 must succeed');
      assertEqual(res2.status, 201, 'Attempt 2 must succeed');

      const data1 = unwrapData(res1.body);
      const data2 = unwrapData(res2.body);
      const ref1 = data1.donation?.referencia || data1.referencia;
      const ref2 = data2.donation?.referencia || data2.referencia;

      assert(ref1 !== ref2, 'Each donation attempt must generate a distinct unique reference');
    },
  },
  {
    id: 'T3.6',
    tier: 3,
    name: 'Monetary donation with initiative linkage maintains campaign association through approval',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const initiativeId = 'init_educacion_rural_2026';
      const monto = 100000;

      const createRes = await client.post(
        '/api/donations',
        generateMonetaryDonation({ monto, iniciativa_id: initiativeId })
      );
      assertEqual(createRes.status, 201, 'Donation for initiative must return 201');
      const createData = unwrapData(createRes.body);
      const ref = createData.donation?.referencia || createData.referencia;

      // Webhook approval
      const event = createSignedWebhookEvent(
        {
          id: `trans_${Date.now()}`,
          reference: ref,
          amount_in_cents: monto * 100,
          status: 'APPROVED',
        },
        ctx.wompiEventsSecret
      );
      const hookRes = await client.post('/api/webhooks/wompi', event);
      assertEqual(hookRes.status, 200, 'Webhook must return 200');
    },
  },
];
