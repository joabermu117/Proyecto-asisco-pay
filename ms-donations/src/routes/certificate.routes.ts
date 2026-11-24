// src/routes/certificate.routes.ts
import { Router } from 'express';
import { certificateController } from '../controllers/certificate.controller.js';
import {
  authMiddleware,
  requireAdmin,
  requireRevisorFiscal,
  requireAdminOrRevisorFiscal,
} from '../middlewares/auth.middleware.js';

const certificateRouter = Router();

/**
 * GET /api/certificates/signers-config
 * Retrieves the persistent institutional signers configuration (Revisor Fiscal & Representante Legal)
 * and their digital signature images from PostgreSQL.
 */
certificateRouter.get(
  '/signers-config',
  (req, res, next) => certificateController.getSignersConfig(req, res, next)
);

/**
 * PUT /api/certificates/signers-config
 * Saves or updates the institutional signers configuration and signature images in PostgreSQL.
 * [SEGURIDAD RBAC - ADMIN O REVISOR FISCAL]: Descomentar `requireAdminOrRevisorFiscal` para activar.
 */
certificateRouter.put(
  '/signers-config',
  requireAdminOrRevisorFiscal,
  (req, res, next) => certificateController.saveSignersConfig(req, res, next)
);

/**
 * POST /api/certificates/signers-config
 * Alternative endpoint to save institutional signers configuration in PostgreSQL.
 * [SEGURIDAD RBAC - ADMIN O REVISOR FISCAL]: Descomentar `requireAdminOrRevisorFiscal` para activar.
 */
certificateRouter.post(
  '/signers-config',
  requireAdminOrRevisorFiscal,
  (req, res, next) => certificateController.saveSignersConfig(req, res, next)
);

/**
 * GET /api/certificates
 * Lists donation certificates with optional query filtering:
 * ?donante_id=...&donacion_id=...&tipo_certificado=...&firmado_por_contador=...
 * [SEGURIDAD RBAC - ADMIN O REVISOR FISCAL]: Listado global del portal administrativo.
 * Descomentar `requireAdminOrRevisorFiscal` para activar.
 */
certificateRouter.get(
  '/',
  requireAdminOrRevisorFiscal,
  (req, res, next) => certificateController.listCertificates(req, res, next)
);

/**
 * POST /api/certificates
 * Creates a new donation certificate (auto-generates numero_consecutivo if omitted).
 * [SEGURIDAD RBAC - ADMIN O REVISOR FISCAL]: Emisión desde el portal administrativo.
 * Descomentar `requireAdminOrRevisorFiscal` para activar.
 */
certificateRouter.post(
  '/',
  requireAdminOrRevisorFiscal,
  (req, res, next) => certificateController.createCertificate(req, res, next)
);

/**
 * GET /api/certificates/consecutivo/:numero_consecutivo
 * Retrieves a certificate by its unique consecutive number.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Cualquier usuario autenticado puede consultar su certificado.
 */
certificateRouter.get(
  '/consecutivo/:numero_consecutivo',
  authMiddleware,
  (req, res, next) => certificateController.getCertificateByConsecutivo(req, res, next)
);

/**
 * GET /api/certificates/stats
 * Aggregates certificates metrics by signed status and type.
 * [SEGURIDAD RBAC - ADMIN O REVISOR FISCAL]: Permitido para ambos roles que gestionan certificados.
 * Note: Declared BEFORE /:id to prevent routing collisions.
 */
certificateRouter.get(
  '/stats',
  requireAdminOrRevisorFiscal,
  (req, res, next) => certificateController.getStats(req, res, next)
);

/**
 * GET /api/certificates/:id
 * Retrieves single certificate details by primary key UUID.
 * [SOLO AUTENTICACIÓN ACTIVA - SIN ROL ADMIN]: Cualquier usuario autenticado puede consultar/descargar su certificado.
 */
certificateRouter.get(
  '/:id',
  authMiddleware,
  (req, res, next) => certificateController.getCertificateById(req, res, next)
);

/**
 * PUT /api/certificates/:id
 * Updates a donation certificate by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
certificateRouter.put(
  '/:id',
  requireAdmin,
  (req, res, next) => certificateController.updateCertificate(req, res, next)
);

/**
 * PATCH /api/certificates/:id
 * Partially updates a donation certificate by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` para activar.
 */
certificateRouter.patch(
  '/:id',
  requireAdmin,
  (req, res, next) => certificateController.updateCertificate(req, res, next)
);

/**
 * PATCH /api/certificates/:id/sign
 * Signs a donation certificate with accountant details (nombre_contador, cedula_contador, tarjeta_profesional_contador, firma_contador_imagen)
 * converting a payment receipt into a valid tax certificate.
 * [SEGURIDAD RBAC - REVISOR FISCAL]: Exclusivo para el rol configurado en ROLE_REVISOR_FISCAL.
 * Descomentar `requireRevisorFiscal` para activar la protección en producción.
 */
certificateRouter.patch(
  '/:id/sign',
  requireRevisorFiscal,
  (req, res, next) => certificateController.signCertificate(req, res, next)
);

/**
 * POST /api/certificates/:id/sign
 * Alternative endpoint to sign a donation certificate with accountant details.
 * [SEGURIDAD RBAC - REVISOR FISCAL]: Exclusivo para el rol configurado en ROLE_REVISOR_FISCAL.
 * Descomentar `requireRevisorFiscal` para activar la protección en producción.
 */
certificateRouter.post(
  '/:id/sign',
  requireRevisorFiscal,
  (req, res, next) => certificateController.signCertificate(req, res, next)
);

/**
 * DELETE /api/certificates/:id
 * Deletes a donation certificate by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para Administrador (ROLE_ADMIN). Descomentar middleware para activar.
 */
certificateRouter.delete(
  '/:id',
  requireAdmin,
  (req, res, next) => certificateController.deleteCertificate(req, res, next)
);

export { certificateRouter };
export default certificateRouter;
