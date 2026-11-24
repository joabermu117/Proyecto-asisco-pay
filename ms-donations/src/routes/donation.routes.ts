// src/routes/donation.routes.ts
import { Router } from 'express';
import { donationController } from '../controllers/donation.controller.js';
import { authMiddleware, requireAdmin } from '../middlewares/auth.middleware.js';

const donationRouter = Router();

/**
 * GET /api/donations
 * Lists donations (and total donation metrics for the Admin Dashboard) with optional query filters:
 * ?donante_id=...&iniciativa_id=...&suscripcion_id=...&tipo=...&estado_transaccion=...&estado_entrega=...
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Protege el listado global y total de donaciones con ROLE_ADMIN.
 * Descomentar `requireAdmin` para activar la seguridad por roles.
 */
donationRouter.get(
  '/',
  requireAdmin,
  (req, res, next) => donationController.listDonations(req, res, next)
);

/**
 * POST /api/donations
 * Registers a new donation (Monetary or In-Kind) using the Strategy Pattern.
 * Returns HTTP 201 with donation details and Wompi checkout payload (for monetary).
 * (Endpoint público para recepción de donaciones desde el portal web)
 */
donationRouter.post('/', (req, res, next) => donationController.createDonation(req, res, next));

/**
 * POST /api/donations/checkout-session
 * Generates a signed Wompi checkout payload (reference + SHA-256 signature)
 * without inserting any record in the database prior to payment approval.
 * (Endpoint público para iniciar pago en pasarela Wompi)
 */
donationRouter.post('/checkout-session', (req, res, next) =>
  donationController.createCheckoutSession(req, res, next)
);

/**
 * POST /api/donations/wompi/sync
 * Synchronizes a donation's transaction status directly with the Wompi API
 * using transactionId (from Wompi redirect-url ?id=...) and/or internal reference.
 * (Endpoint público de confirmación post-pago)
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
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` cuando se active la seguridad.
 */
donationRouter.post(
  '/ref/:reference/simulate-wompi',
  requireAdmin,
  (req, res, next) => donationController.simulateWompiStatus(req, res, next)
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
 * GET /api/donations/public-impact
 * Public endpoint returning aggregated, non-sensitive impact figures for the landing page.
 * Note: Declared BEFORE /:id to prevent routing collisions.
 */
donationRouter.get('/public-impact', (req, res, next) =>
  donationController.getPublicImpact(req, res, next)
);

/**
 * GET /api/donations/stats
 * Retrieves aggregated donation financial and distribution statistics.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Protegido con ROLE_ADMIN.
 * Note: Declared BEFORE /:id to prevent routing collisions.
 */
donationRouter.get(
  '/stats',
  requireAdmin,
  (req, res, next) => donationController.getStats(req, res, next)
);

/**
 * GET /api/donations/:id
 * Retrieves donation details by primary key UUID.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Basta con estar autenticado para consultar una donación individual.
 */
donationRouter.get(
  '/:id',
  authMiddleware,
  (req, res, next) => donationController.getDonationById(req, res, next)
);

/**
 * PATCH /api/donations/:id/delivery-status
 * Updates delivery status (estado_entrega) for in-kind (EN_ESPECIE) donations.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN (gestión de entregas en panel Admin).
 * Descomentar `requireAdmin` para activar.
 */
donationRouter.patch(
  '/:id/delivery-status',
  requireAdmin,
  (req, res, next) => donationController.updateDeliveryStatus(req, res, next)
);

/**
 * PUT /api/donations/:id
 * Updates a donation record by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
donationRouter.put(
  '/:id',
  requireAdmin,
  (req, res, next) => donationController.updateDonation(req, res, next)
);

/**
 * PATCH /api/donations/:id
 * Partially updates a donation record by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
donationRouter.patch(
  '/:id',
  requireAdmin,
  (req, res, next) => donationController.updateDonation(req, res, next)
);

/**
 * DELETE /api/donations/:id
 * Deletes a donation record by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
donationRouter.delete(
  '/:id',
  requireAdmin,
  (req, res, next) => donationController.deleteDonation(req, res, next)
);

export { donationRouter };
export default donationRouter;
