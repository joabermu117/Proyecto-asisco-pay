// tests/runner.ts
import assert from 'node:assert';
import '../src/controllers/notification.controller.js'; // Registra handlers en queueService
import { renderEmailTemplate } from '../src/templates/index.js';
import { queueService } from '../src/services/queue.service.js';
import { emailService } from '../src/services/email.service.js';
import { webSocketService } from '../src/services/websocket.service.js';
import { validatePedagogicalEventPayload } from '../src/dtos/pedagogical-event.dto.js';

async function runTests() {
  console.log('--- Iniciando suite de pruebas de ms-notifications (Email + WebSockets) ---');

  // Test 1: Renderizado de plantilla de agradecimiento de donación
  console.log('\n[TEST 1] Renderizado de DONATION_THANK_YOU...');
  const thankYouHtml = await renderEmailTemplate('DONATION_THANK_YOU', {
    donorName: 'Carlos Mendoza',
    amount: 150000,
    reference: 'ASISCO-MON-123456',
    initiativeTitle: 'Taller de Danza Inclusiva',
  });
  assert(thankYouHtml.includes('Carlos Mendoza'), 'El HTML debe contener el nombre del donante');
  assert(thankYouHtml.includes('150.000'), 'El HTML debe contener el monto formateado en COP');
  console.log('✅ TEST 1 superado con éxito.');

  // Test 2: Renderizado de comprobante de pago y certificado tributario
  console.log('\n[TEST 2] Renderizado de PAYMENT_RECEIPT y TAX_CERTIFICATE...');
  const receiptHtml = await renderEmailTemplate('PAYMENT_RECEIPT', {
    donorName: 'Empresa Solidaria S.A.S.',
    receiptNumber: 'REC-2026-0099',
    amount: 500000,
    paymentMethod: 'PSE (Wompi)',
  });
  assert(receiptHtml.includes('REC-2026-0099'), 'Debe contener el número de comprobante');

  const taxCertHtml = await renderEmailTemplate('TAX_CERTIFICATE', {
    donorName: 'Beatriz Gómez',
    certificateNumber: 'CERT-2026-888',
    amount: 200000,
    signerName: 'Dra. Martha Lucía Pérez',
    signerRole: 'Revisora Fiscal Principal',
  });
  assert(taxCertHtml.includes('CERT-2026-888'), 'Debe contener el consecutivo');
  console.log('✅ TEST 2 superado con éxito.');

  // Test 3: Renderizado de Evaluación Pedagógica (PEDAGOGICAL_ASSESSMENT) con payload exacto del equipo pedagógico
  console.log('\n[TEST 3] Renderizado de PEDAGOGICAL_ASSESSMENT (Método Consuelo)...');
  const assessmentPayload = validatePedagogicalEventPayload({
    evento: 'EVALUACION_COMPLETADA',
    estudiante: {
      idEstudiante: 12,
      nombre: 'Samuel Gómez',
      edad: 7,
      diagnostico: 'Trastorno del Espectro Autista',
    },
    acudiente: {
      idAcudiente: 4,
      nombre: 'Carolina Pérez',
      correo: 'carolina.perez@example.com',
      telefono: '+57 300 1234567',
    },
    resultado: {
      nivelApoyo: 'significativo',
      tituloNivel: 'Nivel de apoyo significativo',
      promedioGlobal: 1.15,
      porcentajeGlobal: 38,
      banderasRojas: [
        {
          idPregunta: 14,
          enunciado: 'Reacciona con llanto o irritabilidad ante ruidos cotidianos',
          nombreArea: 'Socialización y Conducta',
        },
      ],
      recomendacionesProfesionales: [
        'Se sugiere valoración integral por Terapia Ocupacional para perfil sensorial.',
      ],
      pautasRecomendadas: [
        {
          idPauta: 3,
          titulo: 'Ruta visual para transiciones cotidianas',
          descripcionEjercicio: 'Implementar apoyos visuales con anticipación de actividades...',
          pasos: [{ numeroPaso: 1, instruccion: 'Mostrar la tarjeta visual antes del cambio' }],
        },
      ],
    },
  });

  if (assessmentPayload.evento === 'EVALUACION_COMPLETADA') {
    const assessmentHtml = await renderEmailTemplate('PEDAGOGICAL_ASSESSMENT', {
      acudienteNombre: assessmentPayload.acudiente.nombre,
      estudianteNombre: assessmentPayload.estudiante.nombre,
      estudianteEdad: assessmentPayload.estudiante.edad,
      estudianteDiagnostico: assessmentPayload.estudiante.diagnostico,
      ...assessmentPayload.resultado,
    });
    assert(assessmentHtml.includes('Samuel Gómez'), 'Debe contener el nombre del estudiante');
    assert(assessmentHtml.includes('Nivel de apoyo significativo'), 'Debe contener el título del nivel');
    assert(assessmentHtml.includes('Ruta visual para transiciones cotidianas'), 'Debe incluir las pautas');
    assert(assessmentHtml.includes('Terapia Ocupacional'), 'Debe incluir recomendaciones profesionales');
  }
  console.log('✅ TEST 3 superado con éxito.');

  // Test 4: Renderizado de Logro del Estudiante (STUDENT_ACHIEVEMENT) con medalla dinámica
  console.log('\n[TEST 4] Renderizado de STUDENT_ACHIEVEMENT con medallas dinámicas...');
  const logroPayload = validatePedagogicalEventPayload({
    evento: 'LOGRO_REGISTRADO',
    estudiante: { idEstudiante: 12, nombre: 'Samuel Gómez' },
    acudiente: { nombre: 'Carolina Pérez', correo: 'carolina.perez@example.com' },
    logro: {
      idLogro: 5,
      titulo: 'Lavado de manos autónomo',
      descripcion: 'Completa la secuencia de 4 pasos sin apoyo físico',
      areaPedagogica: 'Autonomía e Independencia Personal',
      fecha: '2026-11-09',
      nota: 3.0,
      estado: 'completado',
      mensajeTallerista: '¡Excelente avance! Samuel realizó el secado de manos de forma independiente.',
    },
  });

  if (logroPayload.evento === 'LOGRO_REGISTRADO') {
    const logroHtml = await renderEmailTemplate('STUDENT_ACHIEVEMENT', {
      acudienteNombre: logroPayload.acudiente.nombre,
      estudianteNombre: logroPayload.estudiante.nombre,
      tituloLogro: logroPayload.logro.titulo,
      descripcionLogro: logroPayload.logro.descripcion,
      areaPedagogica: logroPayload.logro.areaPedagogica,
      fecha: logroPayload.logro.fecha,
      nota: logroPayload.logro.nota,
      estado: logroPayload.logro.estado,
      mensajeTallerista: logroPayload.logro.mensajeTallerista,
    });
    assert(logroHtml.includes('🏅'), 'Debe incluir medalla dorada para estado completado');
    assert(logroHtml.includes('👟'), 'Debe incluir ícono de Autonomía');
    assert(logroHtml.includes('Lavado de manos autónomo'), 'Debe contener el título del logro');
    assert(logroHtml.includes('secado de manos'), 'Debe contener la observación del tallerista');
  }
  console.log('✅ TEST 4 superado con éxito.');

  // Test 5: Renderizado de Alerta a la Fundación (SUPPORT_ALERT)
  console.log('\n[TEST 5] Renderizado de SUPPORT_ALERT (Banderas Rojas y Solicitud de Contacto)...');
  const alertHtml = await renderEmailTemplate('SUPPORT_ALERT', {
    tipoAlerta: 'BANDERA_ROJA',
    estudianteNombre: 'Samuel Gómez',
    acudienteNombre: 'Carolina Pérez',
    acudienteCorreo: 'carolina.perez@example.com',
    acudienteTelefono: '+57 300 1234567',
    nivelApoyo: 'significativo',
    banderasRojas: [
      { enunciado: 'Reacciona con llanto ante ruidos cotidianos', nombreArea: 'Conducta' },
    ],
  });
  assert(alertHtml.includes('mailto:carolina.perez@example.com'), 'Debe incluir botón mailto de respuesta directa');
  console.log('✅ TEST 5 superado con éxito.');

  // Test 6: Emisión de Eventos WebSocket a room:fundacion
  console.log('\n[TEST 6] Emisión de eventos WebSocket a room:fundacion...');
  const wsRedFlag = webSocketService.emitRedFlagAlert({
    estudiante: { nombre: 'Samuel Gómez' },
    nivelApoyo: 'significativo',
  });
  const wsContact = webSocketService.emitContactRequestAlert({
    acudiente: { nombre: 'Carolina Pérez' },
    temaConsulta: 'Apoyo en casa',
  });
  const wsLogro = webSocketService.emitStudentAchievement({
    estudiante: { nombre: 'Samuel Gómez' },
    logro: { titulo: 'Lavado de manos autónomo' },
  });
  assert(wsRedFlag && wsContact && wsLogro, 'Los 3 eventos WebSocket deben emitirse correctamente');
  const wsStats = webSocketService.getStats();
  assert(wsStats.recentEvents.length === 3, 'El historial de eventos WS debe registrar las 3 emisiones');
  console.log('✅ TEST 6 superado con éxito.');

  // Test 7: Cola asíncrona InMemoryQueueService
  console.log('\n[TEST 7] Encolamiento y ejecución en InMemoryQueueService...');
  const task = queueService.enqueue('EMAIL', {
    to: 'carolina.perez@example.com',
    subject: 'Resultado de Evaluación',
    template: 'PEDAGOGICAL_ASSESSMENT',
    context: {
      acudienteNombre: 'Carolina Pérez',
      estudianteNombre: 'Samuel Gómez',
      nivelApoyo: 'significativo',
    },
  });
  assert(
    ['WAITING', 'ACTIVE', 'COMPLETED'].includes(task.status),
    `La tarea debe crearse en estado válido`
  );

  await new Promise((resolve) => setTimeout(resolve, 200));

  const stats = queueService.getStats();
  assert(stats.completed >= 1, 'La tarea debe haber completado su procesamiento');
  console.log('✅ TEST 7 superado con éxito.');

  console.log('\n🎉 ¡TODAS LAS PRUEBAS (EMAIL + WEBSOCKETS + EVENTOS PEDAGÓGICOS) PASARON SATISFACTORIAMENTE!');
}

runTests().catch((err) => {
  console.error('❌ Error ejecutando pruebas:', err);
  process.exit(1);
});
