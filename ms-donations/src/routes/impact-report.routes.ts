// src/routes/impact-report.routes.ts
import { Router } from 'express';
import { impactReportController } from '../controllers/impact-report.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const impactReportRouter = Router();

/**
 * GET /api/impact-reports
 * Lists impact reports with optional filtering by ?iniciativa_id=... (Público)
 */
impactReportRouter.get('/', (req, res, next) =>
  impactReportController.listImpactReports(req, res, next)
);

/**
 * POST /api/impact-reports
 * Creates a new impact report for a fundraising initiative.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
impactReportRouter.post(
  '/',
  /* requireAdmin, */
  (req, res, next) => impactReportController.createImpactReport(req, res, next)
);

/**
 * GET /api/impact-reports/:id
 * Retrieves single impact report details with evidences and photos. (Público)
 */
impactReportRouter.get('/:id', (req, res, next) =>
  impactReportController.getImpactReportById(req, res, next)
);

/**
 * PUT /api/impact-reports/:id
 * Updates an impact report by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
impactReportRouter.put(
  '/:id',
  /* requireAdmin, */
  (req, res, next) => impactReportController.updateImpactReport(req, res, next)
);

/**
 * PATCH /api/impact-reports/:id
 * Partially updates an impact report by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
impactReportRouter.patch(
  '/:id',
  /* requireAdmin, */
  (req, res, next) => impactReportController.updateImpactReport(req, res, next)
);

/**
 * DELETE /api/impact-reports/:id
 * Deletes an impact report by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
impactReportRouter.delete(
  '/:id',
  /* requireAdmin, */
  (req, res, next) => impactReportController.deleteImpactReport(req, res, next)
);

export { impactReportRouter };
export default impactReportRouter;
