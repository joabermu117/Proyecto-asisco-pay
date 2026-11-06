// src/middlewares/auth.middleware.ts
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import {
  securityService,
  SecurityService,
  type SecurityUser,
} from '../services/security.service.js';
import { UnauthorizedError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: SecurityUser | undefined;
      token?: string | undefined;
    }
  }
}

/**
 * Creates an Express authentication middleware using the provided SecurityService instance.
 */
export function createAuthMiddleware(
  service: SecurityService = securityService
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers['authorization'] ?? req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedError('Token de autenticación requerido');
      }

      const token = authHeader.substring(7).trim();
      if (!token) {
        throw new UnauthorizedError('Token de autenticación requerido');
      }

      try {
        const user = await service.getUserProfile(token);
        req.user = user;
        req.token = token;
        next();
      } catch (err: unknown) {
        if (err instanceof UnauthorizedError) {
          throw err;
        }
        throw new UnauthorizedError('Token de autenticación inválido o expirado');
      }
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Default singleton authentication middleware.
 */
export const authMiddleware = createAuthMiddleware(securityService);

/**
 * Helper to assert authenticated user on request or throw UnauthorizedError.
 */
export function requireAuthUser(req: Request): SecurityUser {
  if (!req.user) {
    throw new UnauthorizedError('Token de autenticación requerido');
  }
  return req.user;
}
