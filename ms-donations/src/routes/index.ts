// src/routes/index.ts
import { Router } from 'express';
import { authRouter } from './auth.routes.js';
import { donationRouter } from './donation.routes.js';
import { donorRouter } from './donor.routes.js';
import { sponsorshipRouter } from './sponsorship.routes.js';
import { initiativeRouter } from './initiative.routes.js';
import { webhookRouter } from './webhook.routes.js';
import { certificateRouter } from './certificate.routes.js';
import { contributorMessageRouter } from './contributor-message.routes.js';
import { impactReportRouter } from './impact-report.routes.js';
import { evidenceRouter } from './evidence.routes.js';
import { configRouter } from './config.routes.js';

const apiRouter = Router();

/**
 * Subsystem Mount Points under /api:
 * - /api/auth                  -> authRouter
 * - /api/donations             -> donationRouter
 * - /api/donors                -> donorRouter
 * - /api/sponsorships          -> sponsorshipRouter
 * - /api/initiatives           -> initiativeRouter
 * - /api/webhooks              -> webhookRouter
 * - /api/certificates          -> certificateRouter
 * - /api/messages              -> contributorMessageRouter
 * - /api/contributor-messages  -> contributorMessageRouter
 * - /api/impact-reports        -> impactReportRouter
 * - /api/evidences             -> evidenceRouter
 * - /api/config                -> configRouter
 */
apiRouter.use('/auth', authRouter);
apiRouter.use('/donations', donationRouter);
apiRouter.use('/donors', donorRouter);
apiRouter.use('/sponsorships', sponsorshipRouter);
apiRouter.use('/initiatives', initiativeRouter);
apiRouter.use('/webhooks', webhookRouter);
apiRouter.use('/certificates', certificateRouter);
apiRouter.use('/messages', contributorMessageRouter);
apiRouter.use('/contributor-messages', contributorMessageRouter);
apiRouter.use('/impact-reports', impactReportRouter);
apiRouter.use('/evidences', evidenceRouter);
apiRouter.use('/config', configRouter);

export {
  apiRouter,
  authRouter,
  donationRouter,
  donorRouter,
  sponsorshipRouter,
  initiativeRouter,
  webhookRouter,
  certificateRouter,
  contributorMessageRouter,
  impactReportRouter,
  evidenceRouter,
  configRouter,
};
export default apiRouter;
