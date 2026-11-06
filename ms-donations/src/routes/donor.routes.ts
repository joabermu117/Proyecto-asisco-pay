// src/routes/donor.routes.ts
import { Router } from 'express';
import { donorController } from '../controllers/donor.controller.js';

const donorRouter = Router();

/**
 * GET /api/donors
 * Lists all donors with historical donations, sponsorships, certificates, and summary metrics.
 * Supports ?search=...&tipo_persona=...&tipo_documento=...
 */
donorRouter.get('/', (req, res, next) => donorController.listDonors(req, res, next));

/**
 * POST /api/donors
 * Creates or upserts a donor profile.
 */
donorRouter.post('/', (req, res, next) => donorController.createDonor(req, res, next));

/**
 * GET /api/donors/:id
 * Retrieves a single donor by ID with full historical audit trail.
 */
donorRouter.get('/:id', (req, res, next) => donorController.getDonorById(req, res, next));

/**
 * PUT /api/donors/:id
 * Updates a donor profile by ID.
 */
donorRouter.put('/:id', (req, res, next) => donorController.updateDonor(req, res, next));

/**
 * PATCH /api/donors/:id
 * Partially updates a donor profile by ID.
 */
donorRouter.patch('/:id', (req, res, next) => donorController.updateDonor(req, res, next));

/**
 * DELETE /api/donors/:id
 * Deletes a donor profile by ID.
 */
donorRouter.delete('/:id', (req, res, next) => donorController.deleteDonor(req, res, next));

export { donorRouter };
export default donorRouter;
