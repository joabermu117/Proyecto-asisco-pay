// src/routes/certificate.routes.ts
import { Router } from 'express';
import { certificateController } from '../controllers/certificate.controller.js';

const certificateRouter = Router();

/**
 * GET /api/certificates
 * Lists donation certificates with optional query filtering:
 * ?donante_id=...&donacion_id=...&tipo_certificado=...&firmado_por_contador=...
 */
certificateRouter.get('/', (req, res, next) =>
  certificateController.listCertificates(req, res, next)
);

/**
 * POST /api/certificates
 * Creates a new donation certificate (auto-generates numero_consecutivo if omitted).
 */
certificateRouter.post('/', (req, res, next) =>
  certificateController.createCertificate(req, res, next)
);

/**
 * GET /api/certificates/consecutivo/:numero_consecutivo
 * Retrieves a certificate by its unique consecutive number.
 */
certificateRouter.get('/consecutivo/:numero_consecutivo', (req, res, next) =>
  certificateController.getCertificateByConsecutivo(req, res, next)
);

/**
 * GET /api/certificates/:id
 * Retrieves single certificate details by primary key UUID.
 */
certificateRouter.get('/:id', (req, res, next) =>
  certificateController.getCertificateById(req, res, next)
);

/**
 * PUT /api/certificates/:id
 * Updates a donation certificate by ID.
 */
certificateRouter.put('/:id', (req, res, next) =>
  certificateController.updateCertificate(req, res, next)
);

/**
 * PATCH /api/certificates/:id
 * Partially updates a donation certificate by ID.
 */
certificateRouter.patch('/:id', (req, res, next) =>
  certificateController.updateCertificate(req, res, next)
);

/**
 * PATCH /api/certificates/:id/sign
 * Signs a donation certificate with accountant details (nombre_contador, tarjeta_profesional_contador).
 */
certificateRouter.patch('/:id/sign', (req, res, next) =>
  certificateController.signCertificate(req, res, next)
);

/**
 * POST /api/certificates/:id/sign
 * Alternative endpoint to sign a donation certificate with accountant details.
 */
certificateRouter.post('/:id/sign', (req, res, next) =>
  certificateController.signCertificate(req, res, next)
);

/**
 * DELETE /api/certificates/:id
 * Deletes a donation certificate by ID.
 */
certificateRouter.delete('/:id', (req, res, next) =>
  certificateController.deleteCertificate(req, res, next)
);

export { certificateRouter };
export default certificateRouter;
