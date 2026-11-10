// src/middlewares/api-key.middleware.ts
import type { Request, Response, NextFunction } from 'express';
import { ENV } from '../config/env.config.js';
import { hasPermission } from '../config/permissions.config.js';

export function internalAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // 1. Verificación por Internal API Key (M2M entre microservicios)
  const apiKeyHeader = req.headers['x-api-key'];
  if (apiKeyHeader && apiKeyHeader === ENV.NOTIFICATION_API_KEY) {
    return next();
  }

  // 2. Verificación por Bearer Token (Llamadas directas de usuarios administradores)
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    try {
      // Decodificación de payload JWT sin requerir secreto si ya fue emitido por ms-security
      const parts = token.split('.');
      if (parts.length === 3 && parts[1]) {
        const payloadJson = Buffer.from(parts[1], 'base64').toString('utf-8');
        const payload = JSON.parse(payloadJson);
        const roles: string[] = payload.roles || (payload.rol ? [payload.rol] : []);

        // Permitir si tiene rol de administrador o permiso de envío
        if (
          roles.includes('ADMIN') ||
          roles.includes('ADMINISTRADOR') ||
          hasPermission(roles, 'notifications:send:email')
        ) {
          return next();
        }
      }
    } catch {
      // Continuar al fallo 401 si no se pudo parsear
    }
  }

  res.status(401).json({
    success: false,
    message: 'Acceso no autorizado: Se requiere x-api-key válida o token con permisos administrativos.',
  });
}
