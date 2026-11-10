// src/routes/initiative.routes.ts
import { Router } from 'express';
import { initiativeController } from '../controllers/initiative.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const initiativeRouter = Router();

/**
 * GET /api/initiatives
 * Lists all fundraising initiatives with computed funding percentage.
 * Supports optional ?estado query filter (e.g. ?estado=ACTIVA).
 * Returns HTTP 200 with list of initiatives. (Público)
 */
initiativeRouter.get('/', (req, res, next) =>
  initiativeController.listInitiatives(req, res, next)
);

/**
 * GET /api/initiatives/summary
 * Resumen agregado (meta total, recaudado, porcentaje) de las iniciativas ACTIVAS. (Público)
 * Debe declararse antes de '/:id'.
 */
initiativeRouter.get('/summary', (req, res, next) =>
  initiativeController.getActiveSummary(req, res, next)
);

/**
 * GET /api/initiatives/stats
 * Resumen y estadísticas agregadas de iniciativas.
 * Debe declararse antes de '/:id'.
 */
initiativeRouter.get('/stats', (req, res, next) =>
  initiativeController.getStats(req, res, next)
);
/**
 * POST /api/initiatives
 * Creates a new fundraising campaign.
 * Returns HTTP 201 with created initiative record.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
initiativeRouter.post(
  '/',
  /* requireAdmin, */
  (req, res, next) => initiativeController.createInitiative(req, res, next)
);

/**
 * GET /api/initiatives/:id
 * Retrieves single initiative details with impact reports and evidence photos.
 * Returns HTTP 200 with initiative detail. (Público)
 */
initiativeRouter.get('/:id', (req, res, next) =>
  initiativeController.getInitiativeById(req, res, next)
);

/**
 * PUT /api/initiatives/:id
 * Updates a fundraising initiative by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
initiativeRouter.put(
  '/:id',
  /* requireAdmin, */
  (req, res, next) => initiativeController.updateInitiative(req, res, next)
);

/**
 * PATCH /api/initiatives/:id
 * Partially updates a fundraising initiative by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
initiativeRouter.patch(
  '/:id',
  /* requireAdmin, */
  (req, res, next) => initiativeController.updateInitiative(req, res, next)
);

/**
 * DELETE /api/initiatives/:id
 * Deletes a fundraising initiative by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
initiativeRouter.delete(
  '/:id',
  /* requireAdmin, */
  (req, res, next) => initiativeController.deleteInitiative(req, res, next)
);

export { initiativeRouter };
export default initiativeRouter;
