// src/index.ts
import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { ENV } from './config/env.config.js';
import { apiRouter } from './routes/index.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { notificationController } from './controllers/notification.controller.js';
import { webSocketService } from './services/websocket.service.js';

const app = express();
const httpServer = http.createServer(app);

// Inicializar Socket.IO sobre el mismo puerto HTTP
webSocketService.init(httpServer);

// Middlewares
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health Check
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'ms-notifications', websocket: true });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'ms-notifications', websocket: true });
});

// Ruta directa para el monitor de colas de MessagesPage (/admin/queues)
app.get('/admin/queues', notificationController.handleGetMetrics);

// Rutas de API (/api/v1/notificaciones/eventos, /api/v1/notify/email, etc.)
app.use('/api/v1', apiRouter);
app.use('/api', apiRouter);

// Manejador global de errores
app.use(errorHandler);

export function startServer(port = ENV.PORT) {
  httpServer.listen(port, () => {
    console.log(`[ms-notifications] HTTP + WebSocket Server listening on http://localhost:${port}`);
    console.log(`[ms-notifications] Healthcheck: http://localhost:${port}/health`);
    console.log(`[ms-notifications] Pedagogical Events: POST http://localhost:${port}/api/v1/notificaciones/eventos`);
    console.log(`[ms-notifications] Queue & WS Monitor: http://localhost:${port}/admin/queues`);
  });
  return httpServer;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  startServer();
}

export { app, httpServer as server };
export default app;
