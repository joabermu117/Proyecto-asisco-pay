// src/routes/config.routes.ts
import { Router } from 'express';
import { configController } from '../controllers/config.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const configRouter = Router();

/**
 * GET /api/config/system
 * Consulta pública del número de WhatsApp y datos de contacto institucional.
 */
configRouter.get('/system', configController.getSystemConfig);

/**
 * PUT /api/config/system
 * Actualización del número de WhatsApp y datos de contacto institucional.
 * [SEGURIDAD RBAC]: Descomentar `requireAdmin` cuando se active la seguridad por roles.
 */
configRouter.put(
  '/system',
  /* requireAdmin, */
  configController.updateSystemConfig
);

export { configRouter };
export default configRouter;
