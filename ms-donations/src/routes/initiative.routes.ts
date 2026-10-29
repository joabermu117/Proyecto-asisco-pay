// src/routes/initiative.routes.ts
import { Router } from 'express';
import { initiativeController } from '../controllers/initiative.controller.js';

const initiativeRouter = Router();

/**
 * GET /api/initiatives
 * Lists all fundraising initiatives with computed funding percentage.
 * Supports optional ?estado query filter (e.g. ?estado=ACTIVA).
 * Returns HTTP 200 with list of initiatives.
 */
initiativeRouter.get('/', (req, res, next) =>
  initiativeController.listInitiatives(req, res, next)
);

/**
 * POST /api/initiatives
 * Creates a new fundraising campaign.
 * Returns HTTP 201 with created initiative record.
 */
initiativeRouter.post('/', (req, res, next) =>
  initiativeController.createInitiative(req, res, next)
);

/**
 * GET /api/initiatives/:id
 * Retrieves single initiative details with impact reports and evidence photos.
 * Returns HTTP 200 with initiative detail.
 */
initiativeRouter.get('/:id', (req, res, next) =>
  initiativeController.getInitiativeById(req, res, next)
);

/**
 * PUT /api/initiatives/:id
 * Updates a fundraising initiative by ID.
 */
initiativeRouter.put('/:id', (req, res, next) =>
  initiativeController.updateInitiative(req, res, next)
);

/**
 * PATCH /api/initiatives/:id
 * Partially updates a fundraising initiative by ID.
 */
initiativeRouter.patch('/:id', (req, res, next) =>
  initiativeController.updateInitiative(req, res, next)
);

/**
 * DELETE /api/initiatives/:id
 * Deletes a fundraising initiative by ID.
 */
initiativeRouter.delete('/:id', (req, res, next) =>
  initiativeController.deleteInitiative(req, res, next)
);

export { initiativeRouter };
export default initiativeRouter;
