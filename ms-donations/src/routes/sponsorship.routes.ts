// src/routes/sponsorship.routes.ts
import { Router } from 'express';
import { sponsorshipController } from '../controllers/sponsorship.controller.js';
import {
  authMiddleware,
  requireAdmin,
  requireAdminOrCronSecret,
} from '../middlewares/auth.middleware.js';

const sponsorshipRouter = Router();

/**
 * GET /api/sponsorships
 * Lists sponsorships with optional ?estado and ?donante_id filters.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Listado global administrativo del Plan Padrino (ROLE_ADMIN).
 * Descomentar `requireAdmin` para activar.
 */
sponsorshipRouter.get(
  '/',
  requireAdmin,
  (req, res, next) => sponsorshipController.listSponsorships(req, res, next)
);

/**
 * POST /api/sponsorships
 * Registers a new recurring Plan Padrino sponsorship.
 * Returns HTTP 201 with sponsorship record.
 * (Público para que cualquier donante pueda crear su apadrinamiento)
 */
sponsorshipRouter.post('/', (req, res, next) =>
  sponsorshipController.createSponsorship(req, res, next)
);

/**
 * POST /api/sponsorships/process-due
 * Batch-processes all active sponsorships that are due for billing today (MENSUAL or ANUAL).
 * [SEGURIDAD RBAC - ADMIN O CRON AUTOMÁTICO]:
 * Usa `requireAdminOrCronSecret` para que al activar la seguridad:
 *  1) El job automático de Supabase `pg_cron` pueda seguir cobrando enviando el header `x-cron-secret: <CRON_SECRET>` sin romperse.
 *  2) Un usuario `ADMINISTRADOR` pueda disparar el cobro desde el panel administrativo.
 *  3) Ningún tercero no autorizado pueda disparar cobros masivos.
 * Descomentar `requireAdminOrCronSecret` para activar.
 */
sponsorshipRouter.post(
  '/process-due',
  requireAdminOrCronSecret,
  (req, res, next) => sponsorshipController.processDueSponsorships(req, res, next)
);

/**
 * GET /api/sponsorships/stats
 * Aggregates active sponsorship counts and monthly recurring sums.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Protegido con ROLE_ADMIN.
 * Note: Declared BEFORE /:id to prevent routing collisions.
 */
sponsorshipRouter.get(
  '/stats',
  requireAdmin,
  (req, res, next) => sponsorshipController.getStats(req, res, next)
);

/**
 * GET /api/sponsorships/:id
 * Retrieves sponsorship details by primary key UUID.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Cualquier usuario autenticado puede consultar su suscripción.
 */
sponsorshipRouter.get(
  '/:id',
  authMiddleware,
  (req, res, next) => sponsorshipController.getSponsorshipById(req, res, next)
);

/**
 * POST /api/sponsorships/:id/tokenize
 * Tokenizes a Card/Nequi or links a Wompi payment_source_id to a sponsorship.
 * [SOLO AUTENTICACIÓN ACTIVA + TITULARIDAD - SIN EXIGIR ROL ADMIN]:
 * Cualquier padrino autenticado dueño de su suscripción (o un Admin) puede tokenizar su medio de pago.
 */
sponsorshipRouter.post(
  '/:id/tokenize',
  authMiddleware,
  (req, res, next) => sponsorshipController.tokenizePaymentMethod(req, res, next)
);

/**
 * POST /api/sponsorships/:id/charge
 * Triggers a recurring charge on a single sponsorship using its tokenized Wompi payment source.
 * [SEGURIDAD RBAC - ADMIN O CRON AUTOMÁTICO]: Descomentar `requireAdminOrCronSecret` para activar.
 */
sponsorshipRouter.post(
  '/:id/charge',
  requireAdminOrCronSecret,
  (req, res, next) => sponsorshipController.chargeSponsorship(req, res, next)
);

/**
 * PATCH /api/sponsorships/:id/status
 * Updates sponsorship status (ACTIVA, PAUSADA, CANCELADA).
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Permite al padrino autenticado o al admin pausar/reactivar/cancelar.
 */
sponsorshipRouter.patch(
  '/:id/status',
  authMiddleware,
  (req, res, next) => sponsorshipController.updateSponsorshipStatus(req, res, next)
);

/**
 * PUT /api/sponsorships/:id
 * Updates sponsorship fields (cuota_mensual, dia_cobro, estado, frecuencia, token_metodo_pago).
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Permite al padrino autenticado o al admin actualizar su suscripción.
 */
sponsorshipRouter.put(
  '/:id',
  authMiddleware,
  (req, res, next) => sponsorshipController.updateSponsorship(req, res, next)
);

/**
 * PATCH /api/sponsorships/:id
 * Partially updates sponsorship fields.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Permite al padrino autenticado o al admin actualizar su suscripción.
 */
sponsorshipRouter.patch(
  '/:id',
  authMiddleware,
  (req, res, next) => sponsorshipController.updateSponsorship(req, res, next)
);

/**
 * DELETE /api/sponsorships/:id
 * Cancels an active sponsorship and records cancellation timestamp.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Permite al padrino autenticado o al admin cancelar su suscripción.
 */
sponsorshipRouter.delete(
  '/:id',
  authMiddleware,
  (req, res, next) => sponsorshipController.cancelSponsorship(req, res, next)
);

/**
 * POST /api/sponsorships/:id/cancel
 * Alternative endpoint to cancel an active sponsorship.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Permite al padrino autenticado o al admin cancelar su suscripción.
 */
sponsorshipRouter.post(
  '/:id/cancel',
  authMiddleware,
  (req, res, next) => sponsorshipController.cancelSponsorship(req, res, next)
);

export { sponsorshipRouter };
export default sponsorshipRouter;
