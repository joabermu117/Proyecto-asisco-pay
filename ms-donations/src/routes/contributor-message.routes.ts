// src/routes/contributor-message.routes.ts
import { Router } from 'express';
import { contributorMessageController } from '../controllers/contributor-message.controller.js';

const contributorMessageRouter = Router();

/**
 * GET /api/messages (and /api/contributor-messages)
 * Lists contributor communication messages with optional query filtering:
 * ?donante_id=...&donacion_id=...&tipo_canal=...&estado_envio=...
 */
contributorMessageRouter.get('/', (req, res, next) =>
  contributorMessageController.listMessages(req, res, next)
);

/**
 * POST /api/messages
 * Logs/creates a new contributor communication message.
 */
contributorMessageRouter.post('/', (req, res, next) =>
  contributorMessageController.createMessage(req, res, next)
);

/**
 * GET /api/messages/:id
 * Retrieves a single contributor message by ID.
 */
contributorMessageRouter.get('/:id', (req, res, next) =>
  contributorMessageController.getMessageById(req, res, next)
);

/**
 * PUT /api/messages/:id
 * Updates a contributor message by ID.
 */
contributorMessageRouter.put('/:id', (req, res, next) =>
  contributorMessageController.updateMessage(req, res, next)
);

/**
 * PATCH /api/messages/:id
 * Partially updates a contributor message by ID.
 */
contributorMessageRouter.patch('/:id', (req, res, next) =>
  contributorMessageController.updateMessage(req, res, next)
);

/**
 * PATCH /api/messages/:id/status
 * Updates the delivery status (PENDIENTE, ENVIADO, FALLIDO) and fecha_envio of a message.
 */
contributorMessageRouter.patch('/:id/status', (req, res, next) =>
  contributorMessageController.updateMessageStatus(req, res, next)
);

/**
 * DELETE /api/messages/:id
 * Deletes a contributor message by ID.
 */
contributorMessageRouter.delete('/:id', (req, res, next) =>
  contributorMessageController.deleteMessage(req, res, next)
);

export { contributorMessageRouter };
export default contributorMessageRouter;
