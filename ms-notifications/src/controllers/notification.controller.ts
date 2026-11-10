// src/controllers/notification.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { validateEmailPayload } from '../dtos/email-notification.dto.js';
import { validatePushPayload } from '../dtos/push-notification.dto.js';
import { queueService } from '../services/queue.service.js';
import { emailService } from '../services/email.service.js';
import { pushService } from '../services/push.service.js';

// Registrar los handlers de ejecución de la cola
queueService.registerHandler('EMAIL', async (payload) => {
  return await emailService.sendEmail(payload);
});

queueService.registerHandler('PUSH', async (payload) => {
  return await pushService.sendPush(payload);
});

export class NotificationController {
  /**
   * POST /api/v1/notify/email
   * Encola el despacho de un correo electrónico y responde de inmediato (202 Accepted).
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
   * POST /api/v1/notify/push
   * Encola el despacho de una notificación push para la app pedagógica (202 Accepted).
   */
  public handleSendPush = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = validatePushPayload(req.body);
      const task = queueService.enqueue('PUSH', dto);

      res.status(202).json({
        success: true,
        message: 'Notificación push encolada para despacho asíncrono.',
        taskId: task.id,
        status: task.status,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/notify/metrics (y /admin/queues)
   * Devuelve el estado de la cola en tiempo real para el panel de observabilidad.
   */
  public handleGetMetrics = async (
    _req: Request,
    res: Response
  ): Promise<void> => {
    const stats = queueService.getStats();
    res.status(200).json({
      success: true,
      service: 'ms-notifications',
      uptime: process.uptime(),
      stats,
    });
  };
}

export const notificationController = new NotificationController();
