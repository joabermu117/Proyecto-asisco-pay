// src/middlewares/auth.middleware.ts
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import {
  securityService,
  SecurityService,
  type SecurityUser,
} from '../services/security.service.js';
import {
  getAdminRoles,
  getRevisorFiscalRoles,
  hasAnyRole,
} from '../config/roles.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: SecurityUser | undefined;
      token?: string | undefined;
    }
  }
}

/**
 * Extracts and validates the Bearer token from the Authorization header,
 * resolving the user profile (and role) via SecurityService (cached for 5 minutes).
 */
async function authenticateRequest(
  req: Request,
  service: SecurityService
): Promise<SecurityUser> {
  if (req.user && req.token) {
    return req.user;
  }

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
    return user;
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      throw err;
    }
    throw new UnauthorizedError('Token de autenticación inválido o expirado');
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
      await authenticateRequest(req, service);
      next();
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
 * Creates a Role-Based Access Control (RBAC) middleware.
 * 1. Authenticates the user via Bearer token against ms-security (using the 5-minute in-memory role cache).
 * 2. Verifies that the user's role matches at least one of the allowed roles resolved from environment variables.
 * 3. Throws HTTP 403 ForbiddenError if the user lacks the required role.
 */
export function createRoleMiddleware(
  allowedRolesOrResolver: string[] | (() => string[]),
  service: SecurityService = securityService
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await authenticateRequest(req, service);
      const allowedRoles =
        typeof allowedRolesOrResolver === 'function'
          ? allowedRolesOrResolver()
          : allowedRolesOrResolver;

      if (!hasAnyRole(user, allowedRoles)) {
        const expectedLabel = allowedRoles.join(' o ');
        throw new ForbiddenError(
          `Acceso denegado: Se requiere el rol '${expectedLabel}' para realizar esta operación (rol actual: '${user.rol}')`
        );
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Helper factory to protect an endpoint with one or more explicit role names.
 */
export function requireRoles(...roles: string[]): RequestHandler {
  return createRoleMiddleware(roles, securityService);
}

/**
 * Middleware exclusivo para el rol de Administrador (configurable vía env ROLE_ADMIN, por defecto "ADMINISTRADOR").
 * Consulta y cachea el rol del usuario durante 5 minutos desde ms-security.
 */
export const requireAdmin: RequestHandler = createRoleMiddleware(
  () => getAdminRoles(),
  securityService
);

/**
 * Middleware exclusivo para el rol de Revisor Fiscal / Contador (configurable vía env ROLE_REVISOR_FISCAL, por defecto "REVISOR_FISCAL").
 * Protege los endpoints de firma de comprobantes para convertirlos en certificados tributarios.
 */
export const requireRevisorFiscal: RequestHandler = createRoleMiddleware(
  () => getRevisorFiscalRoles(),
  securityService
);

/**
 * Middleware combinado para endpoints donde tanto el Administrador como el Revisor Fiscal tienen acceso
 * (por ejemplo, consulta del listado y detalle de certificados pendientes de firma).
 */
export const requireAdminOrRevisorFiscal: RequestHandler = createRoleMiddleware(
  () => [...getAdminRoles(), ...getRevisorFiscalRoles()],
  securityService
);

/**
 * Creates a middleware that allows either:
 * 1. Automated Cron / Scheduler execution via `x-cron-secret` header matching `process.env.CRON_SECRET`
 *    (so Supabase pg_cron or external schedulers can trigger recurring sponsorship billing without a human JWT), OR
 * 2. An authenticated user with the Administrator role (`ROLE_ADMIN`) verified via ms-security (5-minute cache).
 */
export function createAdminOrCronSecretMiddleware(
  service: SecurityService = securityService
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const configuredCronSecret = (process.env['CRON_SECRET'] || '').trim();
      const headerCronSecret =
        typeof req.headers['x-cron-secret'] === 'string'
          ? req.headers['x-cron-secret'].trim()
          : '';

      if (configuredCronSecret.length > 0 && headerCronSecret === configuredCronSecret) {
        next();
        return;
      }

      const user = await authenticateRequest(req, service);
      const adminRoles = getAdminRoles();
      if (!hasAnyRole(user, adminRoles)) {
        const expectedLabel = adminRoles.join(' o ');
        throw new ForbiddenError(
          `Acceso denegado: Se requiere el rol '${expectedLabel}' o un header x-cron-secret válido para ejecutar cobros recurrentes (rol actual: '${user.rol}')`
        );
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Middleware para proteger los endpoints de cobro automático del Plan Padrino (`/process-due` y `/:id/charge`)
 * permitiendo el paso al Cron automático (vía header `x-cron-secret`) o a un Administrador (`ROLE_ADMIN`).
 */
export const requireAdminOrCronSecret: RequestHandler =
  createAdminOrCronSecretMiddleware(securityService);

/**
 * Helper to assert authenticated user on request or throw UnauthorizedError.
 */
export function requireAuthUser(req: Request): SecurityUser {
  if (!req.user) {
    throw new UnauthorizedError('Token de autenticación requerido');
  }
  return req.user;
}
