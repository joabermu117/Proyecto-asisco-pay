// src/routes/webhook.routes.ts
import { Router } from 'express';
import { webhookController } from '../controllers/webhook.controller.js';

const webhookRouter = Router();

/**
 * POST /api/webhooks/wompi
 * Processes incoming payment transaction event from Wompi gateway.
 * Performs timing-safe checksum verification and idempotent atomic state mutation.
 * Returns HTTP 200 on successful processing or idempotent skip.
 */
webhookRouter.post('/wompi', (req, res, next) =>
  webhookController.handleWompiWebhook(req, res, next)
);

export { webhookRouter };
export default webhookRouter;
