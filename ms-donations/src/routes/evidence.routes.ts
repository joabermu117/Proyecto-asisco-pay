// src/routes/evidence.routes.ts
import express, { Router } from 'express';
import { evidenceController } from '../controllers/evidence.controller.js';

const evidenceRouter = Router();

// Dedicated JSON parser with 10MB limit for Base64 photo upload endpoints
const photoUploadJsonParser = express.json({ limit: '10mb' });

/**
 * GET /api/evidences
 * Lists evidences with optional filtering by ?reporte_impacto_id=...
 */
evidenceRouter.get('/', (req, res, next) =>
  evidenceController.listEvidences(req, res, next)
);

/**
 * POST /api/evidences
 * Creates a new evidence record (and optional initial photos via url_foto or file_base64).
 */
evidenceRouter.post('/', photoUploadJsonParser, (req, res, next) =>
  evidenceController.createEvidence(req, res, next)
);

/**
 * DELETE /api/evidences/photos/:photoId
 * Deletes an evidence photo by photo ID (and removes file from Supabase Storage).
 */
evidenceRouter.delete('/photos/:photoId', (req, res, next) =>
  evidenceController.deleteEvidencePhoto(req, res, next)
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
 */
evidenceRouter.put('/:id', (req, res, next) =>
  evidenceController.updateEvidence(req, res, next)
);

/**
 * PATCH /api/evidences/:id
 * Partially updates an evidence record by ID.
 */
evidenceRouter.patch('/:id', (req, res, next) =>
  evidenceController.updateEvidence(req, res, next)
);

/**
 * DELETE /api/evidences/:id
 * Deletes an evidence record by ID (and removes associated photos from Supabase Storage).
 */
evidenceRouter.delete('/:id', (req, res, next) =>
  evidenceController.deleteEvidence(req, res, next)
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
 * Uploads a photo to Supabase Storage (via file_base64) or registers a url_foto for an evidence record.
 */
evidenceRouter.post('/:id/photos', photoUploadJsonParser, (req, res, next) =>
  evidenceController.addEvidencePhoto(req, res, next)
);

/**
 * POST /api/evidences/:id/photos/upload
 * Explicit alias for uploading a photo to Supabase Storage and linking it to the evidence record.
 */
evidenceRouter.post('/:id/photos/upload', photoUploadJsonParser, (req, res, next) =>
  evidenceController.addEvidencePhoto(req, res, next)
);

/**
 * DELETE /api/evidences/:id/photos/:photoId
 * Deletes a photo associated with an evidence record.
 */
evidenceRouter.delete('/:id/photos/:photoId', (req, res, next) =>
  evidenceController.deleteEvidencePhoto(req, res, next)
);

export { evidenceRouter };
export default evidenceRouter;
