// src/routes/contributor-message.routes.ts
import { Router } from 'express';
import { contributorMessageController } from '../controllers/contributor-message.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const contributorMessageRouter = Router();

/**
 * GET /api/messages (and /api/contributor-messages)
 * Lists contributor communication messages with optional query filtering:
 * ?donante_id=...&donacion_id=...&tipo_canal=...&estado_envio=...
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Bitácora administrativa de comunicaciones (ROLE_ADMIN).
 * Descomentar `requireAdmin` para activar.
 */
contributorMessageRouter.get(
  '/',
  requireAdmin,
  (req, res, next) => contributorMessageController.listMessages(req, res, next)
);

/**
 * POST /api/messages
 * Logs/creates a new contributor communication message (usado por formularios públicos de especie/voluntariado y por el admin).
 */
contributorMessageRouter.post('/', (req, res, next) =>
  contributorMessageController.createMessage(req, res, next)
);

/**
 * GET /api/messages/stats
 * Aggregates contributor communication counts by delivery status and channel.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Protegido con ROLE_ADMIN.
 * Note: Declared BEFORE /:id to prevent routing collisions.
 */
contributorMessageRouter.get(
  '/stats',
  requireAdmin,
  (req, res, next) => contributorMessageController.getStats(req, res, next)
);

/**
 * GET /api/messages/:id
 * Retrieves a single contributor message by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
contributorMessageRouter.get(
  '/:id',
  requireAdmin,
  (req, res, next) => contributorMessageController.getMessageById(req, res, next)
);

/**
 * PUT /api/messages/:id
 * Updates a contributor message by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
contributorMessageRouter.put(
  '/:id',
  requireAdmin,
  (req, res, next) => contributorMessageController.updateMessage(req, res, next)
);

/**
 * PATCH /api/messages/:id
 * Partially updates a contributor message by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
contributorMessageRouter.patch(
  '/:id',
  requireAdmin,
  (req, res, next) => contributorMessageController.updateMessage(req, res, next)
);

/**
 * PATCH /api/messages/:id/status
 * Updates the delivery status (PENDIENTE, ENVIADO, FALLIDO) and fecha_envio of a message.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
contributorMessageRouter.patch(
  '/:id/status',
  requireAdmin,
  (req, res, next) => contributorMessageController.updateMessageStatus(req, res, next)
);

/**
 * DELETE /api/messages/:id
 * Deletes a contributor message by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
contributorMessageRouter.delete(
  '/:id',
  requireAdmin,
  (req, res, next) => contributorMessageController.deleteMessage(req, res, next)
);

export { contributorMessageRouter };
export default contributorMessageRouter;
