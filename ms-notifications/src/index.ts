// src/index.ts
import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { ENV } from './config/env.config.js';
import { apiRouter } from './routes/index.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { notificationController } from './controllers/notification.controller.js';

const app = express();

// Middlewares
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health Check
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'ms-notifications' });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'ms-notifications' });
});

// Ruta directa para el monitor de colas de MessagesPage (/admin/queues)
app.get('/admin/queues', notificationController.handleGetMetrics);

// Rutas de API
app.use('/api/v1', apiRouter);
app.use('/api', apiRouter);

// Manejador global de errores
app.use(errorHandler);

let server: any = null;

export function startServer(port = ENV.PORT) {
  server = app.listen(port, () => {
    console.log(`[ms-notifications] Server listening on http://localhost:${port}`);
    console.log(`[ms-notifications] Healthcheck: http://localhost:${port}/health`);
    console.log(`[ms-notifications] Queue Monitor: http://localhost:${port}/admin/queues`);
  });
  return server;
}

// Iniciar automáticamente si se ejecuta directamente
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  startServer();
}

export { app, server };
export default app;
