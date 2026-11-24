// src/routes/evidence.routes.ts
import express, { Router } from 'express';
import { evidenceController } from '../controllers/evidence.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const evidenceRouter = Router();

// Dedicated JSON parser with 10MB limit for Base64 photo upload endpoints
const photoUploadJsonParser = express.json({ limit: '10mb' });

/**
 * GET /api/evidences
 * Lists evidences with optional filtering by ?reporte_impacto_id=... or ?search=...
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Descomentar `requireAdmin` si el banco de evidencias es exclusivo de admin.
 */
evidenceRouter.get(
  '/',
  requireAdmin,
  (req, res, next) => evidenceController.listEvidences(req, res, next)
);

/**
 * POST /api/evidences
 * Creates a new evidence record (with titulo, descripcion, and photos via url_foto or file_base64).
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
evidenceRouter.post(
  '/',
  requireAdmin,
  photoUploadJsonParser,
  (req, res, next) => evidenceController.createEvidence(req, res, next)
);

/**
 * DELETE /api/evidences/photos/:photoId
 * Deletes an evidence photo by photo ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
evidenceRouter.delete(
  '/photos/:photoId',
  requireAdmin,
  (req, res, next) => evidenceController.deleteEvidencePhoto(req, res, next)
);

/**
 * GET /api/evidences/stats
 * Aggregates total evidences and associated photos.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Protegido con ROLE_ADMIN.
 * Note: Declared BEFORE /:id to prevent routing collisions.
 */
evidenceRouter.get(
  '/stats',
  requireAdmin,
  (req, res, next) => evidenceController.getStats(req, res, next)
);

/**
 * GET /api/evidences/:id
 * Retrieves single evidence details with associated photos.
 */
evidenceRouter.get('/:id', (req, res, next) =>
  evidenceController.getEvidenceById(req, res, next)
);

/**
 * PUT /api/evidences/:id
 * Updates an evidence record by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
evidenceRouter.put(
  '/:id',
  requireAdmin,
  photoUploadJsonParser,
  (req, res, next) => evidenceController.updateEvidence(req, res, next)
);

/**
 * PATCH /api/evidences/:id
 * Partially updates an evidence record by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
evidenceRouter.patch(
  '/:id',
  requireAdmin,
  photoUploadJsonParser,
  (req, res, next) => evidenceController.updateEvidence(req, res, next)
);

/**
 * DELETE /api/evidences/:id
 * Deletes an evidence record by ID.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
evidenceRouter.delete(
  '/:id',
  requireAdmin,
  (req, res, next) => evidenceController.deleteEvidence(req, res, next)
);

/**
 * GET /api/evidences/:id/photos
 * Lists all photos for a specific evidence record.
 */
evidenceRouter.get('/:id/photos', (req, res, next) =>
  evidenceController.listEvidencePhotos(req, res, next)
);

/**
 * POST /api/evidences/:id/photos
 * Uploads a photo (via file_base64) or registers a url_foto for an evidence record.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
evidenceRouter.post(
  '/:id/photos',
  requireAdmin,
  photoUploadJsonParser,
  (req, res, next) => evidenceController.addEvidencePhoto(req, res, next)
);

/**
 * POST /api/evidences/:id/photos/upload
 * Explicit alias for uploading a photo and linking it to the evidence record.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
evidenceRouter.post(
  '/:id/photos/upload',
  requireAdmin,
  photoUploadJsonParser,
  (req, res, next) => evidenceController.addEvidencePhoto(req, res, next)
);

/**
 * DELETE /api/evidences/:id/photos/:photoId
 * Deletes a photo associated with an evidence record.
 * [SEGURIDAD RBAC - ADMINISTRADOR]: Exclusivo para ROLE_ADMIN. Descomentar para activar.
 */
evidenceRouter.delete(
  '/:id/photos/:photoId',
  requireAdmin,
  (req, res, next) => evidenceController.deleteEvidencePhoto(req, res, next)
);

export { evidenceRouter };
export default evidenceRouter;
