// src/routes/index.ts
import { Router } from 'express';
import { notificationRouter } from './notification.routes.js';

export const apiRouter = Router();

apiRouter.use('/notify', notificationRouter);
apiRouter.use('/notificaciones', notificationRouter);
