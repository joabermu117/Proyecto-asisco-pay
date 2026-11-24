// src/middlewares/error.middleware.ts
import type { Request, Response, NextFunction } from 'express';

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[ms-notifications ERROR]', err);
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Error interno en el servicio de notificaciones',
    details: err.details || undefined,
  });
}
