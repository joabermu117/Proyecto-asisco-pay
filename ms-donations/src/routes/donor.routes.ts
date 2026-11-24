// src/routes/donor.routes.ts
import { Router } from 'express';
import { donorController } from '../controllers/donor.controller.js';
import { authMiddleware, requireAdmin } from '../middlewares/auth.middleware.js';

const donorRouter = Router();

/**
 * GET /api/donors
 * Lists all donors with historical donations, sponsorships, certificates, and summary metrics.
 * Supports ?search=...&tipo_persona=...&tipo_documento=...
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Directorio global de donantes del panel admin (ROLE_ADMIN).
 * Descomentar `requireAdmin` para activar.
 */
donorRouter.get(
  '/',
  requireAdmin,
  (req, res, next) => donorController.listDonors(req, res, next)
);

/**
 * POST /api/donors
 * Creates or upserts a donor profile (usado también en postulaciones de voluntariado y registro).
 */
donorRouter.post('/', (req, res, next) => donorController.createDonor(req, res, next));

/**
 * GET /api/donors/stats
 * Aggregated demographic and sponsorship metrics for donors.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Protegido con ROLE_ADMIN.
 * Note: Declared BEFORE /:id to prevent routing collisions.
 */
donorRouter.get(
  '/stats',
  requireAdmin,
  (req, res, next) => donorController.getStats(req, res, next)
);

/**
 * GET /api/donors/:id
 * Retrieves a single donor by ID with full historical audit trail.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Basta con que el usuario esté autenticado.
 */
donorRouter.get(
  '/:id',
  authMiddleware,
  (req, res, next) => donorController.getDonorById(req, res, next)
);

/**
 * PUT /api/donors/:id
 * Updates a donor profile by ID.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Basta con que el usuario esté autenticado.
 */
donorRouter.put(
  '/:id',
  authMiddleware,
  (req, res, next) => donorController.updateDonor(req, res, next)
);

/**
 * PATCH /api/donors/:id
 * Partially updates a donor profile by ID.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Basta con que el usuario esté autenticado.
 */
donorRouter.patch(
  '/:id',
  authMiddleware,
  (req, res, next) => donorController.updateDonor(req, res, next)
);

/**
 * DELETE /api/donors/:id
 * Deletes a donor profile by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para el panel de administración (ROLE_ADMIN).
 * Descomentar `requireAdmin` para activar.
 */
donorRouter.delete(
  '/:id',
  requireAdmin,
  (req, res, next) => donorController.deleteDonor(req, res, next)
);

export { donorRouter };
export default donorRouter;
