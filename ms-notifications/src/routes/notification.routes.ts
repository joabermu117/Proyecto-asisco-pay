// src/routes/notification.routes.ts
import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { internalAuthMiddleware } from '../middlewares/api-key.middleware.js';

export const notificationRouter = Router();

// Endpoints protegidos para despacho
notificationRouter.post('/email', internalAuthMiddleware, notificationController.handleSendEmail);
notificationRouter.post('/push', internalAuthMiddleware, notificationController.handleSendPush);

// Endpoint de observabilidad de colas (utilizado por MessagesPage.jsx de client-app)
notificationRouter.get('/metrics', notificationController.handleGetMetrics);
notificationRouter.get('/queues', notificationController.handleGetMetrics);
