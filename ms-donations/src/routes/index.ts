// src/routes/index.ts
import { Router } from 'express';
import { donationRouter } from './donation.routes.js';
import { sponsorshipRouter } from './sponsorship.routes.js';
import { initiativeRouter } from './initiative.routes.js';
import { webhookRouter } from './webhook.routes.js';

const apiRouter = Router();

/**
 * Subsystem Mount Points under /api:
 * - /api/donations     -> donationRouter
 * - /api/sponsorships  -> sponsorshipRouter
 * - /api/initiatives    -> initiativeRouter
 * - /api/webhooks       -> webhookRouter
 */
apiRouter.use('/donations', donationRouter);
apiRouter.use('/sponsorships', sponsorshipRouter);
apiRouter.use('/initiatives', initiativeRouter);
apiRouter.use('/webhooks', webhookRouter);

export {
  apiRouter,
  donationRouter,
  sponsorshipRouter,
  initiativeRouter,
  webhookRouter,
};
export default apiRouter;
