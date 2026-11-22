// src/routes/auth.routes.ts
import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { sponsorshipController } from '../controllers/sponsorship.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import {
  assertValidLookupDonorDTO,
  assertValidRegisterDonorDTO,
  assertValidQuickRegisterDonorDTO,
  assertValidLoginDTO,
  assertValidChangePasswordDTO,
  assertValidUpdateMySponsorshipDTO,
} from '../dtos/auth.dto.js';

const authRouter = Router();

// Public Authentication & Lookup Endpoints
authRouter.post(
  '/lookup-donor',
  validateBody(assertValidLookupDonorDTO),
  authController.lookupDonor
);

authRouter.post(
  '/register-donor',
  validateBody(assertValidRegisterDonorDTO),
  authController.registerDonor
);

authRouter.post(
  '/registro',
  validateBody(assertValidRegisterDonorDTO),
  authController.registerDonor
);

authRouter.post(
  '/quick-register',
  validateBody(assertValidQuickRegisterDonorDTO),
  authController.quickRegisterDonor
);

authRouter.post(
  '/ingreso-rapido',
  validateBody(assertValidQuickRegisterDonorDTO),
  authController.quickRegisterDonor
);

authRouter.post(
  '/login',
  validateBody(assertValidLoginDTO),
  authController.login
);

// Protected Endpoints (Require Bearer Token)
authRouter.get('/me', authMiddleware, authController.getProfile);
authRouter.get('/perfil', authMiddleware, authController.getProfile);

authRouter.patch(
  '/cambiar-contrasena',
  authMiddleware,
  validateBody(assertValidChangePasswordDTO),
  authController.changePassword
);

authRouter.patch(
  '/me/sponsorships/:id',
  authMiddleware,
  validateBody(assertValidUpdateMySponsorshipDTO),
  authController.updateMySponsorship
);

authRouter.post(
  '/me/sponsorships/:id/tokenize',
  authMiddleware,
  (req, res, next) => sponsorshipController.tokenizePaymentMethod(req, res, next)
);

export { authRouter };
export default authRouter;
