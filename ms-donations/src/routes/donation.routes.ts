// src/routes/donation.routes.ts
import { Router } from 'express';
import { donationController } from '../controllers/donation.controller.js';

const donationRouter = Router();

/**
 * GET /api/donations
 * Lists donations with optional query filters:
 * ?donante_id=...&iniciativa_id=...&suscripcion_id=...&tipo=...&estado_transaccion=...&estado_entrega=...
 */
donationRouter.get('/', (req, res, next) => donationController.listDonations(req, res, next));

/**
 * POST /api/donations
 * Registers a new donation (Monetary or In-Kind) using the Strategy Pattern.
 * Returns HTTP 201 with donation details and Wompi checkout payload (for monetary).
 */
donationRouter.post('/', (req, res, next) => donationController.createDonation(req, res, next));

/**
 * POST /api/donations/checkout-session
 * Generates a signed Wompi checkout payload (reference + SHA-256 signature)
 * without inserting any record in the database prior to payment approval.
 */
donationRouter.post('/checkout-session', (req, res, next) =>
  donationController.createCheckoutSession(req, res, next)
);

/**
 * POST /api/donations/wompi/sync
 * Synchronizes a donation's transaction status directly with the Wompi API
 * using transactionId (from Wompi redirect-url ?id=...) and/or internal reference.
 */
donationRouter.post('/wompi/sync', (req, res, next) =>
  donationController.syncWompiTransaction(req, res, next)
);

/**
 * GET /api/donations/wompi/transaction/:transactionId
 * Verifies and retrieves the donation associated with a Wompi transaction ID.
 */
donationRouter.get('/wompi/transaction/:transactionId', (req, res, next) =>
  donationController.getByWompiTransactionId(req, res, next)
);

/**
 * GET /api/donations/ref/:reference
 * Retrieves donation details by unique Wompi reference (spec path).
 */
donationRouter.get('/ref/:reference', (req, res, next) =>
  donationController.getDonationByReference(req, res, next)
);

/**
 * POST /api/donations/ref/:reference/simulate-wompi
 * Provisional sandbox endpoint to toggle gateway status (PENDING <-> APPROVED <-> DECLINED)
 * before production Wompi merchant credentials are configured.
 */
donationRouter.post('/ref/:reference/simulate-wompi', (req, res, next) =>
  donationController.simulateWompiStatus(req, res, next)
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

/**
 * PATCH /api/donations/:id/delivery-status
 * Updates delivery status (estado_entrega) for in-kind (EN_ESPECIE) donations.
 */
donationRouter.patch('/:id/delivery-status', (req, res, next) =>
  donationController.updateDeliveryStatus(req, res, next)
);

/**
 * PUT /api/donations/:id
 * Updates a donation record by ID.
 */
donationRouter.put('/:id', (req, res, next) =>
  donationController.updateDonation(req, res, next)
);

/**
 * PATCH /api/donations/:id
 * Partially updates a donation record by ID.
 */
donationRouter.patch('/:id', (req, res, next) =>
  donationController.updateDonation(req, res, next)
);

/**
 * DELETE /api/donations/:id
 * Deletes a donation record by ID.
 */
donationRouter.delete('/:id', (req, res, next) =>
  donationController.deleteDonation(req, res, next)
);

export { donationRouter };
export default donationRouter;
