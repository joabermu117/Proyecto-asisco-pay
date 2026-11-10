// tests/runner.ts
import assert from 'node:assert';
import '../src/controllers/notification.controller.js'; // Registra los handlers en queueService
import { renderEmailTemplate } from '../src/templates/index.js';
import { queueService } from '../src/services/queue.service.js';
import { emailService } from '../src/services/email.service.js';
import { pushService } from '../src/services/push.service.js';

async function runTests() {
  console.log('--- Iniciando suite de pruebas de ms-notifications ---');

  // Test 1: Renderizado de plantilla de agradecimiento de donación
  console.log('\n[TEST 1] Renderizado de DONATION_THANK_YOU...');
  const thankYouHtml = await renderEmailTemplate('DONATION_THANK_YOU', {
    donorName: 'Carlos Mendoza',
    amount: 150000,
    reference: 'ASISCO-MON-123456',
    initiativeTitle: 'Taller de Danza Inclusiva',
  });
  assert(thankYouHtml.includes('Carlos Mendoza'), 'El HTML debe contener el nombre del donante');
  assert(thankYouHtml.includes('ASISCO UP'), 'El HTML debe contener la marca institucional ASISCO UP');
  assert(thankYouHtml.includes('150.000'), 'El HTML debe contener el monto formateado en COP');
  console.log('✅ TEST 1 superado con éxito.');

  // Test 2: Renderizado de comprobante de pago
  console.log('\n[TEST 2] Renderizado de PAYMENT_RECEIPT...');
  const receiptHtml = await renderEmailTemplate('PAYMENT_RECEIPT', {
    donorName: 'Empresa Solidaria S.A.S.',
    receiptNumber: 'REC-2026-0099',
    amount: 500000,
    paymentMethod: 'PSE (Wompi)',
    downloadUrl: 'http://localhost:5173/mi-cuenta?tab=certificados',
  });
  assert(receiptHtml.includes('REC-2026-0099'), 'El HTML debe contener el número de comprobante');
  assert(receiptHtml.includes('Empresa Solidaria S.A.S.'), 'El HTML debe contener el nombre');
  console.log('✅ TEST 2 superado con éxito.');

  // Test 3: Renderizado de certificado tributario firmado
  console.log('\n[TEST 3] Renderizado de TAX_CERTIFICATE...');
  const taxCertHtml = await renderEmailTemplate('TAX_CERTIFICATE', {
    donorName: 'Beatriz Gómez',
    certificateNumber: 'CERT-2026-888',
    amount: 200000,
    signerName: 'Dra. Martha Lucía Pérez',
    signerRole: 'Revisora Fiscal Principal',
  });
  assert(taxCertHtml.includes('CERT-2026-888'), 'El HTML debe contener el consecutivo');
  assert(taxCertHtml.includes('Dra. Martha Lucía Pérez'), 'El HTML debe contener los datos del firmante');
  console.log('✅ TEST 3 superado con éxito.');

  // Test 4: Renderizado de reporte de impacto
  console.log('\n[TEST 4] Renderizado de IMPACT_REPORT...');
  const impactHtml = await renderEmailTemplate('IMPACT_REPORT', {
    donorName: 'Comunidad de Padrinos',
    reportTitle: 'Graduación Taller Síndrome de Down 2026',
    summary: '30 jóvenes culminaron su proceso formativo con éxito.',
    initiativeTitle: 'Talleres Inclusivos',
  });
  assert(impactHtml.includes('Graduación Taller Síndrome de Down 2026'), 'Debe contener el título');
  console.log('✅ TEST 4 superado con éxito.');

  // Test 5: Despacho de Email (Modo Mock/Dev)
  console.log('\n[TEST 5] Envío de Email con EmailService...');
  const emailResult = await emailService.sendEmail({
    to: 'donante.prueba@example.com',
    subject: 'Prueba unitaria',
    template: 'DONATION_THANK_YOU',
    recipientName: 'Donante Test',
    context: {
      amount: 50000,
      reference: 'REF-TEST-001',
    },
  });
  assert(emailResult.success === true, 'El envío en modo mock debe ser exitoso');
  console.log('✅ TEST 5 superado con éxito.');

  // Test 6: Despacho de Push Notifications (Modo Mock/Dev para App Pedagógica)
  console.log('\n[TEST 6] Envío de Push Notifications con PushService...');
  const pushResult = await pushService.sendPush({
    tokens: ['mock_fcm_token_parent_123'],
    title: 'Recordatorio Pedagógico ASISCO',
    body: 'Hoy tenemos sesión de estimulación cognitiva a las 3:00 PM.',
    category: 'ACTIVITY',
  });
  assert(pushResult.success === true, 'El envío push en modo mock debe ser exitoso');
  assert(pushResult.successCount === 1, 'Debe registrar 1 token procesado');
  console.log('✅ TEST 6 superado con éxito.');

  // Test 7: Cola asíncrona InMemoryQueueService con procesamiento y estadísticas
  console.log('\n[TEST 7] Encolamiento y ejecución en InMemoryQueueService...');
  const task = queueService.enqueue('EMAIL', {
    to: 'queue.test@example.com',
    subject: 'Tarea en cola',
    template: 'PAYMENT_RECEIPT',
  });
  assert(
    ['WAITING', 'ACTIVE', 'COMPLETED'].includes(task.status),
    `La tarea debe crearse en estado válido (actual: ${task.status})`
  );

  // Esperar brevemente a que el microtask termine
  await new Promise((resolve) => setTimeout(resolve, 200));

  const stats = queueService.getStats();
  assert(stats.completed >= 1, 'La tarea debe haber completado su procesamiento');
  console.log('✅ TEST 7 superado con éxito. Métricas de cola:', stats);

  console.log('\n🎉 ¡TODAS LAS PRUEBAS DE ms-notifications PASARON SATISFACTORIAMENTE!');
}

runTests().catch((err) => {
  console.error('❌ Error ejecutando pruebas:', err);
  process.exit(1);
});
