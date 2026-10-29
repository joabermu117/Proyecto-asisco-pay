// src/routes/impact-report.routes.ts
import { Router } from 'express';
import { impactReportController } from '../controllers/impact-report.controller.js';

const impactReportRouter = Router();

/**
 * GET /api/impact-reports
 * Lists impact reports with optional filtering by ?iniciativa_id=...
 */
impactReportRouter.get('/', (req, res, next) =>
  impactReportController.listImpactReports(req, res, next)
);

/**
 * POST /api/impact-reports
 * Creates a new impact report for a fundraising initiative.
 */
impactReportRouter.post('/', (req, res, next) =>
  impactReportController.createImpactReport(req, res, next)
);

/**
 * GET /api/impact-reports/:id
 * Retrieves single impact report details with evidences and photos.
 */
impactReportRouter.get('/:id', (req, res, next) =>
  impactReportController.getImpactReportById(req, res, next)
);

/**
 * PUT /api/impact-reports/:id
 * Updates an impact report by ID.
 */
impactReportRouter.put('/:id', (req, res, next) =>
  impactReportController.updateImpactReport(req, res, next)
);

/**
 * PATCH /api/impact-reports/:id
 * Partially updates an impact report by ID.
 */
impactReportRouter.patch('/:id', (req, res, next) =>
  impactReportController.updateImpactReport(req, res, next)
);

/**
 * DELETE /api/impact-reports/:id
 * Deletes an impact report by ID.
 */
impactReportRouter.delete('/:id', (req, res, next) =>
  impactReportController.deleteImpactReport(req, res, next)
);

export { impactReportRouter };
export default impactReportRouter;
