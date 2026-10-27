// src/routes/donation.routes.ts
import { Router } from 'express';
import { donationController } from '../controllers/donation.controller.js';

const donationRouter = Router();

/**
 * POST /api/donations
 * Registers a new donation (Monetary or In-Kind) using the Strategy Pattern.
 * Returns HTTP 201 with donation details and Wompi checkout payload (for monetary).
 */
donationRouter.post('/', (req, res, next) => donationController.createDonation(req, res, next));

/**
 * GET /api/donations/ref/:reference
 * Retrieves donation details by unique Wompi reference (spec path).
 */
donationRouter.get('/ref/:reference', (req, res, next) =>
  donationController.getDonationByReference(req, res, next)
);

/**
 * GET /api/donations/reference/:reference
 * Retrieves donation details by unique Wompi reference (E2E test suite alias).
 * Note: Declared BEFORE /:id to prevent routing collisions.
 */
donationRouter.get('/reference/:reference', (req, res, next) =>
  donationController.getDonationByReference(req, res, next)
);

/**
 * GET /api/donations/:id
 * Retrieves donation details by primary key UUID.
 */
donationRouter.get('/:id', (req, res, next) => donationController.getDonationById(req, res, next));

export { donationRouter };
export default donationRouter;
