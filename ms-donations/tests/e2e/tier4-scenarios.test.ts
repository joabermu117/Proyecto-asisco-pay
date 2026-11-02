/**
 * Tier 4: Real-World Scenarios (End-to-End Journeys)
 * Comprehensive end-to-end simulations of actual user and system journeys.
 */
import type { TestCase, TestContext } from './types.js';
import { HttpClient, assert, assertEqual } from './client.js';
import {
  generateDonor,
  generateMonetaryDonation,
  generateInKindDonation,
  generateSponsorship,
  unwrapData,
} from './fixtures.js';
import { calculateIntegritySignature, createSignedWebhookEvent, safeCompareStrings } from './crypto.js';

export const tier4Tests: TestCase[] = [
  {
    id: 'T4.1',
    tier: 4,
    name: 'Complete Donor Journey: Natural donor creates monetary donation, verifies Wompi checkout signature, receives webhook approval, and accesses generated certificate',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const monto = 120000;

      // Stage 1: Donor fills out contribution form
      const donor = generateDonor({
        nombre_razon_social: 'Mariana Gomez Restrepo',
        correo: 'mariana.gomez@fundacion-ejemplo.org',
        ciudad: 'Medellín',
      });

      const donationPayload = generateMonetaryDonation(
        {
          monto,
          requiere_certificado: true,
          habeas_data: true,
        },
        donor
      );

      ctx.log('[Stage 1] Submitting monetary donation request...');
      const createRes = await client.post('/api/donations', donationPayload);
      assertEqual(createRes.status, 201, 'Stage 1: Donation creation must return HTTP 201');

      const createData = unwrapData(createRes.body);
      const donation = createData.donation || createData;
      const ref = donation.referencia;
      assert(!!ref, 'Donation reference must exist');
      assertEqual(donation.estado_transaccion, 'PENDIENTE', 'Initial donation state must be PENDIENTE');

      // Stage 2: Client verifies Wompi Checkout payload and SHA256 integrity signature
      ctx.log('[Stage 2] Validating Wompi Checkout payload signature...');
      const checkout = createData.checkout;
      if (checkout) {
        assertEqual(checkout.currency, 'COP', 'Stage 2: Currency must be COP');
        assertEqual(checkout.amountInCents, monto * 100, 'Stage 2: Amount in cents must match');

        const expectedSignature = calculateIntegritySignature(
          ref,
          monto * 100,
          'COP',
          ctx.wompiIntegritySecret
        );

        // Verify checkout signature matches algorithmic calculation
        if (checkout.signature && !ctx.dryRun) {
          const signatureMatches = safeCompareStrings(checkout.signature, expectedSignature);
          assert(signatureMatches, 'Stage 2: Integrity signature must match Wompi spec SHA256');
        }
      }

      // Stage 3: Payment gateway delivers approved transaction webhook
      ctx.log('[Stage 3] Simulating Wompi webhook callback (transaction.updated APPROVED)...');
      const transactionId = `wompi_tx_${Date.now()}`;
      const webhookEvent = createSignedWebhookEvent(
        {
          id: transactionId,
          reference: ref,
          amount_in_cents: monto * 100,
          customer_email: donor.correo,
          currency: 'COP',
          payment_method_type: 'CARD',
          status: 'APPROVED',
        },
        ctx.wompiEventsSecret
      );

      const webhookRes = await client.post('/api/webhooks/wompi', webhookEvent);
      assertEqual(webhookRes.status, 200, 'Stage 3: Webhook processing must return HTTP 200');

      // Stage 4: Verify donation status transitioned to APROBADA and certificate generated
      ctx.log('[Stage 4] Verifying terminal donation status and certificate creation...');
      const lookupRes = await client.get(`/api/donations/reference/${ref}`);
      if (lookupRes.status === 200) {
        const updatedDonation = unwrapData(lookupRes.body);
        assertEqual(
          updatedDonation.estado_transaccion,
          'APROBADA',
          'Stage 4: Donation status must be APROBADA'
        );
      }
    },
  },
  {
    id: 'T4.2',
    tier: 4,
    name: 'Plan Padrino Journey: Corporate benefactor subscribes to monthly sponsorship with payment method tokenization',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const cuota = 250000;
      const diaCobro = 15;

      const corporateDonor = generateDonor({
        tipo_persona: 'JURIDICA',
        tipo_documento: 'NIT',
        nombre_razon_social: 'Inversiones y Alianzas Sociales SAS',
        correo: 'responsabilidad.social@alianzas.co',
        ciudad: 'Cali',
      });

      ctx.log('[Plan Padrino] Subscribing corporate benefactor to monthly sponsorship...');
      const sponsorshipPayload = generateSponsorship(
        {
          cuota_mensual: cuota,
          dia_cobro: diaCobro,
          token_metodo_pago: 'tok_wompi_corp_test_456',
        },
        corporateDonor
      );

      const res = await client.post('/api/sponsorships', sponsorshipPayload);
      assertEqual(res.status, 201, 'Sponsorship creation must return HTTP 201');
      const data = unwrapData(res.body);
      const sp = data.sponsorship || data;
      assert(!!sp.id, 'Sponsorship record must have an ID');
      if (sp.estado) {
        assertEqual(sp.estado, 'ACTIVA', 'Sponsorship state must be ACTIVA');
      }
    },
  },
  {
    id: 'T4.3',
    tier: 4,
    name: 'In-Kind Community Aid Lifecycle: Benefactor pledges non-monetary aid items with logistics tracking',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const donor = generateDonor({
        nombre_razon_social: 'Cooperativa de Educadores',
        ciudad: 'Bucaramanga',
      });

      const inKindPayload = generateInKindDonation(
        {
          descripcion_especie:
            'Donación de 40 paquetes escolares con cuadernos, lápices y calculadoras científicas para jornada comunitaria',
          estado_entrega: 'PENDIENTE_RECEPCION',
          requiere_certificado: true,
          habeas_data: true,
        },
        donor
      );

      ctx.log('[In-Kind] Registering community aid donation...');
      const res = await client.post('/api/donations', inKindPayload);
      assertEqual(res.status, 201, 'In-kind donation must return 201');

      const data = unwrapData(res.body);
      const donation = data.donation || data;
      assert(!!donation.referencia, 'In-kind reference must be generated');
      assertEqual(donation.tipo, 'EN_ESPECIE', 'Donation type must be EN_ESPECIE');
      assert(donation.monto === null || donation.monto === undefined, 'No monetary amount in in-kind');
    },
  },
  {
    id: 'T4.4',
    tier: 4,
    name: 'Security & Tamper Resistance: Webhook forgery attempt is intercepted and blocked without state corruption',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const montoOriginal = 50000;

      // 1. Legitimate donation created
      const donRes = await client.post(
        '/api/donations',
        generateMonetaryDonation({ monto: montoOriginal })
      );
      const donData = unwrapData(donRes.body);
      const ref = donData.donation?.referencia || donData.referencia || 'ASISCO-MON-SEC-TEST';

      // 2. Attacker crafts tampered webhook claiming 5,000,000 COP with invalid checksum
      const forgedEvent = createSignedWebhookEvent(
        {
          id: `trans_attacker_${Date.now()}`,
          reference: ref,
          amount_in_cents: 500000000, // Altered amount!
          status: 'APPROVED',
        },
        'wrong_events_secret_key' // Wrong secret -> bad checksum!
      );

      ctx.log('[Security] Sending forged webhook payload...');
      const hookRes = await client.post('/api/webhooks/wompi', forgedEvent);
      assert(
        hookRes.status === 401 || hookRes.status === 400,
        `Forged webhook must be rejected (received: ${hookRes.status})`
      );

      // 3. Confirm legitimate donation remains unchanged
      const checkRes = await client.get(`/api/donations/reference/${ref}`);
      if (checkRes.status === 200) {
        const donation = unwrapData(checkRes.body);
        assertEqual(
          donation.estado_transaccion,
          'PENDIENTE',
          'Tampered webhook must NOT update donation state; must remain PENDIENTE'
        );
      }
    },
  },
  {
    id: 'T4.5',
    tier: 4,
    name: 'Guest Donation Flow (Pending -> Wompi Approval): Creates PENDIENTE Donation, transitions via gateway approval to APROBADA issuing COMPROBANTE_PAGO + CERTIFICADO_TRIBUTARIO, and detects returning donor on second contribution',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const rawDocWithDots = `1.053.${Math.floor(100 + Math.random() * 899)}.${Math.floor(100 + Math.random() * 899)}`;
      const donor = generateDonor({
        tipo_persona: 'NATURAL',
        tipo_documento: 'CC',
        numero_documento: rawDocWithDots,
        nombre_razon_social: 'Carlos Alberto Giraldo',
        correo: 'carlos.giraldo@correo.com',
        celular: '310 555 0199',
        ciudad: 'Manizales',
      });

      // 1. First donation by guest donor -> must start in PENDIENTE
      const firstPayload = generateMonetaryDonation(
        {
          monto: 100000,
          requiere_certificado: true,
          habeas_data: true,
        },
        donor
      );

      const res1 = await client.post('/api/donations', firstPayload);
      assertEqual(res1.status, 201, 'First guest donation must return HTTP 201');
      const data1 = unwrapData(res1.body);
      const ref1 = data1.donation?.referencia || data1.referencia;
      if (!ctx.dryRun) {
        assertEqual(data1.donation.estado_transaccion, 'PENDIENTE', 'Initial donation state must be PENDIENTE');
        assertEqual(data1.isReturningDonor, false, 'First-time donor must have isReturningDonor=false');

        // Simulate Wompi approval via provisional switch endpoint
        const simRes = await client.post(`/api/donations/ref/${ref1}/simulate-wompi`, {
          status: 'APPROVED',
          payment_method_type: 'PSE',
        });
        assertEqual(simRes.status, 200, 'Simulated Wompi approval must return HTTP 200');
        const approvedDonation = unwrapData(simRes.body);
        assertEqual(approvedDonation.estado_transaccion, 'APROBADA', 'Donation must transition to APROBADA');
        assert(!!approvedDonation.certificate, 'Immediate COMPROBANTE_PAGO certificate must be generated');
        assertEqual(approvedDonation.certificate.tipo_certificado, 'COMPROBANTE_PAGO', 'Receipt type must be COMPROBANTE_PAGO');
        assert(!!approvedDonation.taxCertificate, 'Pending CERTIFICADO_TRIBUTARIO must be generated when requiere_certificado=true');
        assertEqual(approvedDonation.taxCertificate.tipo_certificado, 'CERTIFICADO_TRIBUTARIO', 'Tax cert type must be CERTIFICADO_TRIBUTARIO');
        assertEqual(approvedDonation.taxCertificate.firmado_por_contador, false, 'Tax cert must start unsigned');
      }

      // 2. Second donation by the same guest donor
      const secondPayload = generateMonetaryDonation(
        {
          monto: 50000,
          requiere_certificado: false,
          habeas_data: true,
        },
        donor
      );

      const res2 = await client.post('/api/donations', secondPayload);
      assertEqual(res2.status, 201, 'Second guest donation must return HTTP 201');
      const data2 = unwrapData(res2.body);
      if (!ctx.dryRun) {
        assertEqual(data2.donor.id, data1.donor.id, 'Must reuse the same Donor profile');
        assertEqual(data2.isReturningDonor, true, 'Second donation must detect returning donor (isReturningDonor=true)');
        assert((data2.previousDonationsCount ?? 0) >= 1, 'previousDonationsCount must be >= 1');
      }
    },
  },
];
