// src/routes/sponsorship.routes.ts
import { Router } from 'express';
import { sponsorshipController } from '../controllers/sponsorship.controller.js';

const sponsorshipRouter = Router();

/**
 * GET /api/sponsorships
 * Lists sponsorships with optional ?estado and ?donante_id filters.
 */
sponsorshipRouter.get('/', (req, res, next) =>
  sponsorshipController.listSponsorships(req, res, next)
);

/**
 * POST /api/sponsorships
 * Registers a new recurring Plan Padrino sponsorship.
 * Returns HTTP 201 with sponsorship record.
 */
sponsorshipRouter.post('/', (req, res, next) =>
  sponsorshipController.createSponsorship(req, res, next)
);

/**
 * POST /api/sponsorships/process-due
 * Batch-processes all active sponsorships that are due for billing today (MENSUAL or ANUAL).
 */
sponsorshipRouter.post('/process-due', (req, res, next) =>
  sponsorshipController.processDueSponsorships(req, res, next)
);

/**
 * GET /api/sponsorships/:id
 * Retrieves sponsorship details by primary key UUID.
 * Returns HTTP 200 with sponsorship record.
 */
sponsorshipRouter.get('/:id', (req, res, next) =>
  sponsorshipController.getSponsorshipById(req, res, next)
);

/**
 * POST /api/sponsorships/:id/tokenize
 * Tokenizes a Card/Nequi or links a Wompi payment_source_id to a sponsorship.
 */
sponsorshipRouter.post('/:id/tokenize', (req, res, next) =>
  sponsorshipController.tokenizePaymentMethod(req, res, next)
);

/**
 * POST /api/sponsorships/:id/charge
 * Triggers a recurring charge on a single sponsorship using its tokenized Wompi payment source.
 */
sponsorshipRouter.post('/:id/charge', (req, res, next) =>
  sponsorshipController.chargeSponsorship(req, res, next)
);

/**
 * PATCH /api/sponsorships/:id/status
 * Updates sponsorship status (ACTIVA, PAUSADA, CANCELADA).
 */
sponsorshipRouter.patch('/:id/status', (req, res, next) =>
  sponsorshipController.updateSponsorshipStatus(req, res, next)
);

/**
 * PUT /api/sponsorships/:id
 * Updates sponsorship fields (cuota_mensual, dia_cobro, estado, frecuencia, token_metodo_pago).
 */
sponsorshipRouter.put('/:id', (req, res, next) =>
  sponsorshipController.updateSponsorship(req, res, next)
);

/**
 * PATCH /api/sponsorships/:id
 * Partially updates sponsorship fields.
 */
sponsorshipRouter.patch('/:id', (req, res, next) =>
  sponsorshipController.updateSponsorship(req, res, next)
);

/**
 * DELETE /api/sponsorships/:id
 * Cancels an active sponsorship and records cancellation timestamp.
 * Returns HTTP 200 with cancelled record.
 */
sponsorshipRouter.delete('/:id', (req, res, next) =>
  sponsorshipController.cancelSponsorship(req, res, next)
);

/**
 * POST /api/sponsorships/:id/cancel
 * Alternative endpoint to cancel an active sponsorship.
 */
sponsorshipRouter.post('/:id/cancel', (req, res, next) =>
  sponsorshipController.cancelSponsorship(req, res, next)
);

export { sponsorshipRouter };
export default sponsorshipRouter;
