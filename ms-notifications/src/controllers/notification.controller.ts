// src/controllers/notification.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { ENV } from '../config/env.config.js';
import { validateEmailPayload } from '../dtos/email-notification.dto.js';
import { validatePedagogicalEventPayload } from '../dtos/pedagogical-event.dto.js';
import { queueService } from '../services/queue.service.js';
import { emailService } from '../services/email.service.js';
import { webSocketService } from '../services/websocket.service.js';

// Registrar los handlers de ejecución de la cola
queueService.registerHandler('EMAIL', async (payload) => {
  return await emailService.sendEmail(payload);
});

queueService.registerHandler('WEBSOCKET', async (payload: { event: string; data: any }) => {
  return webSocketService.emitToFoundation(payload.event, payload.data);
});

export class NotificationController {
  /**
   * POST /api/v1/notify/email
   * Encola el despacho de un correo electrónico directo (ej. desde ms-donations) y responde 202 Accepted.
   */
  public handleSendEmail = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = validateEmailPayload(req.body);
      const task = queueService.enqueue('EMAIL', dto);

      res.status(202).json({
        success: true,
        message: 'Notificación de correo encolada para despacho asíncrono.',
        taskId: task.id,
        status: task.status,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/notificaciones/eventos (y /api/v1/notify/events)
   * Procesa los eventos de negocio del módulo pedagógico (EVALUACION_COMPLETADA, LOGRO_REGISTRADO, SOLICITUD_CONTACTO),
   * disparando automáticamente los correos en React Email y las emisiones WebSocket a room:fundacion.
   */
  public handlePedagogicalEvent = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const eventDto = validatePedagogicalEventPayload(req.body);
      const taskIds: string[] = [];
      const wsEventsEmitted: string[] = [];

      if (eventDto.evento === 'EVALUACION_COMPLETADA') {
        const { estudiante, acudiente, resultado } = eventDto;

        // 1. Enviar correo de resumen del Nivel de Apoyo y Pautas Recomendadas al acudiente
        const parentEmailTask = queueService.enqueue('EMAIL', {
          to: acudiente.correo,
          subject: `Resultado de Evaluación y Pautas Pedagógicas: ${estudiante.nombre} - ASISCO UP`,
          template: 'PEDAGOGICAL_ASSESSMENT',
          recipientName: acudiente.nombre,
          context: {
            acudienteNombre: acudiente.nombre,
            estudianteNombre: estudiante.nombre,
            estudianteEdad: estudiante.edad,
            estudianteDiagnostico: estudiante.diagnostico,
            nivelApoyo: resultado.nivelApoyo,
            tituloNivel: resultado.tituloNivel,
            promedioGlobal: resultado.promedioGlobal,
            porcentajeGlobal: resultado.porcentajeGlobal,
            recomendacionesProfesionales: resultado.recomendacionesProfesionales || [],
            pautasRecomendadas: resultado.pautasRecomendadas || [],
            banderasRojas: resultado.banderasRojas || [],
          },
        });
        taskIds.push(parentEmailTask.id);

        // 2. Si el nivel es significativo o existen banderas rojas: emitir WebSocket + Email de alerta a la fundación
        const hasRedFlags =
          resultado.nivelApoyo === 'significativo' ||
          (Array.isArray(resultado.banderasRojas) && resultado.banderasRojas.length > 0);

        if (hasRedFlags) {
          webSocketService.emitRedFlagAlert({
            evento: 'alerta:bandera-roja',
            estudiante,
            acudiente,
            nivelApoyo: resultado.nivelApoyo,
            tituloNivel: resultado.tituloNivel,
            banderasRojas: resultado.banderasRojas || [],
            fecha: new Date().toISOString(),
          });
          wsEventsEmitted.push('alerta:bandera-roja');

          if (ENV.FOUNDATION_ALERT_EMAILS.length > 0) {
            const alertEmailTask = queueService.enqueue('EMAIL', {
              to: ENV.FOUNDATION_ALERT_EMAILS,
              replyTo: acudiente.correo,
              subject: `🚨 Alerta Pedagógica (Nivel ${resultado.nivelApoyo.toUpperCase()}): ${estudiante.nombre}`,
              template: 'SUPPORT_ALERT',
              context: {
                tipoAlerta: 'BANDERA_ROJA',
                estudianteNombre: estudiante.nombre,
                estudianteEdad: estudiante.edad,
                estudianteDiagnostico: estudiante.diagnostico,
                acudienteNombre: acudiente.nombre,
                acudienteCorreo: acudiente.correo,
                acudienteTelefono: acudiente.telefono,
                nivelApoyo: resultado.nivelApoyo,
                banderasRojas: resultado.banderasRojas || [],
              },
            });
            taskIds.push(alertEmailTask.id);
          }
        }
      } else if (eventDto.evento === 'LOGRO_REGISTRADO') {
        const { estudiante, acudiente, logro } = eventDto;

        // 1. Enviar correo de felicitación por logro al acudiente
        const achievementTask = queueService.enqueue('EMAIL', {
          to: acudiente.correo,
          subject: `🏅 ¡Nuevos avances de ${estudiante.nombre}!: ${logro.titulo} - ASISCO UP`,
          template: 'STUDENT_ACHIEVEMENT',
          recipientName: acudiente.nombre,
          context: {
            acudienteNombre: acudiente.nombre,
            estudianteNombre: estudiante.nombre,
            tituloLogro: logro.titulo,
            descripcionLogro: logro.descripcion,
            areaPedagogica: logro.areaPedagogica,
            fecha: logro.fecha,
            nota: logro.nota,
            estado: logro.estado,
            mensajeTallerista: logro.mensajeTallerista,
          },
        });
        taskIds.push(achievementTask.id);

        // 2. Emitir evento WebSocket para refrescar el tablero del tallerista en vivo
        webSocketService.emitStudentAchievement({
          evento: 'estudiante:logro',
          estudiante,
          acudiente,
          logro,
          fechaEmision: new Date().toISOString(),
        });
        wsEventsEmitted.push('estudiante:logro');
      } else if (eventDto.evento === 'SOLICITUD_CONTACTO') {
        const { estudiante, acudiente, consulta } = eventDto;
        const temaConsulta =
          consulta?.temaConsulta || eventDto.temaConsulta || 'Orientación Pedagógica';
        const mensaje = consulta?.mensaje || eventDto.mensaje || '';
        const respuestaTallerista =
          consulta?.respuestaTallerista || eventDto.respuestaTallerista;
        const nombreTallerista =
          consulta?.nombreTallerista || eventDto.nombreTallerista || 'Equipo Pedagógico ASISCO UP';

        if (eventDto.tipo === 'RESPUESTA_TALLERISTA' || respuestaTallerista) {
          // Enviar correo con la respuesta del tallerista al acudiente
          const responseTask = queueService.enqueue('EMAIL', {
            to: acudiente.correo,
            subject: `Respuesta a tu solicitud de orientación: ${temaConsulta} - ASISCO UP`,
            template: 'SUPPORT_ALERT',
            recipientName: acudiente.nombre,
            context: {
              tipoAlerta: 'RESPUESTA_TALLERISTA',
              estudianteNombre: estudiante?.nombre || 'tu hijo/a',
              acudienteNombre: acudiente.nombre,
              temaConsulta,
              mensaje,
              respuestaTallerista,
              nombreTallerista,
            },
          });
          taskIds.push(responseTask.id);
        } else {
          // 1. Emitir WebSocket alerta:solicitud-contacto a room:fundacion
          webSocketService.emitContactRequestAlert({
            evento: 'alerta:solicitud-contacto',
            estudiante,
            acudiente,
            temaConsulta,
            mensaje,
            fecha: new Date().toISOString(),
          });
          wsEventsEmitted.push('alerta:solicitud-contacto');

          // 2. Enviar correo de alerta a los correos institucionales de la fundación
          if (ENV.FOUNDATION_ALERT_EMAILS.length > 0) {
            const contactTask = queueService.enqueue('EMAIL', {
              to: ENV.FOUNDATION_ALERT_EMAILS,
              replyTo: acudiente.correo,
              subject: `📩 Nueva Solicitud de Orientación Familiar: ${acudiente.nombre} (${temaConsulta})`,
              template: 'SUPPORT_ALERT',
              context: {
                tipoAlerta: 'SOLICITUD_CONTACTO',
                estudianteNombre: estudiante?.nombre || 'No especificado',
                acudienteNombre: acudiente.nombre,
                acudienteCorreo: acudiente.correo,
                acudienteTelefono: acudiente.telefono,
                temaConsulta,
                mensaje,
              },
            });
            taskIds.push(contactTask.id);
          }
        }
      }

      res.status(202).json({
        success: true,
        evento: eventDto.evento,
        message: `Evento ${eventDto.evento} procesado y despachado exitosamente.`,
        queuedEmailTasks: taskIds,
        emittedWebSocketEvents: wsEventsEmitted,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/notify/metrics (y /admin/queues)
   * Devuelve el estado de la cola asíncrona y las conexiones WebSocket en tiempo real.
   */
  public handleGetMetrics = async (
    _req: Request,
    res: Response
  ): Promise<void> => {
    const stats = queueService.getStats();
    const wsStats = webSocketService.getStats();
    res.status(200).json({
      success: true,
      service: 'ms-notifications',
      uptime: process.uptime(),
      stats,
      websocket: wsStats,
    });
  };
}

export const notificationController = new NotificationController();
