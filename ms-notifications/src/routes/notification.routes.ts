// src/routes/notification.routes.ts
import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { internalAuthMiddleware } from '../middlewares/api-key.middleware.js';

export const notificationRouter = Router();

// Endpoint directo de correo (usado por ms-donations)
notificationRouter.post('/email', internalAuthMiddleware, notificationController.handleSendEmail);

// Endpoint unificado de eventos pedagógicos (EVALUACION_COMPLETADA, LOGRO_REGISTRADO, SOLICITUD_CONTACTO)
notificationRouter.post('/eventos', internalAuthMiddleware, notificationController.handlePedagogicalEvent);
notificationRouter.post('/events', internalAuthMiddleware, notificationController.handlePedagogicalEvent);

// Endpoint de observabilidad de colas y WebSockets
notificationRouter.get('/metrics', notificationController.handleGetMetrics);
notificationRouter.get('/queues', notificationController.handleGetMetrics);
