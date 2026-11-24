// src/controllers/auth.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { authService, AuthService } from '../services/auth.service.js';
import {
  assertValidLookupDonorDTO,
  assertValidRegisterDonorDTO,
  assertValidQuickRegisterDonorDTO,
  assertValidLoginDTO,
  assertValidChangePasswordDTO,
  assertValidUpdateMySponsorshipDTO,
} from '../dtos/auth.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, UnauthorizedError } from '../utils/errors.js';

export class AuthController {
  constructor(private readonly service: AuthService = authService) {}

  /**
   * POST /api/auth/lookup-donor
   */
  public lookupDonor = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidLookupDonorDTO(req.body);
      const result = await this.service.lookupDonor(dto);
      if (!result) {
        res.status(200).json({
          success: true,
          data: null,
          message: 'Donante no encontrado',
        });
        return;
      }
      res.status(200).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  /**
   * POST /api/auth/register-donor & POST /api/auth/registro
   */
  public registerDonor = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidRegisterDonorDTO(req.body);
      const result = await this.service.registerDonor(dto);
      res.status(201).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  /**
   * POST /api/auth/quick-register & POST /api/auth/ingreso-rapido
   */
  public quickRegisterDonor = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidQuickRegisterDonorDTO(req.body);
      const result = await this.service.quickRegisterDonor(dto);
      res.status(201).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  /**
   * POST /api/auth/login
   */
  public login = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidLoginDTO(req.body);
      const result = await this.service.login(dto);
      res.status(200).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  /**
   * GET /api/auth/me & GET /api/auth/perfil
   */
  public getProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const user = req.user;
      const token = req.token;
      if (!user || !user.id || !token) {
        throw new UnauthorizedError('Token de autenticación requerido');
      }

      const result = await this.service.getDonorProfile(user.id, token);
      res.status(200).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  /**
   * PATCH /api/auth/cambiar-contrasena
   */
  public changePassword = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const token = req.token;
      if (!token) {
        throw new UnauthorizedError('Token de autenticación requerido');
      }

      const dto = assertValidChangePasswordDTO(req.body);
      const result = await this.service.changePassword(token, dto);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  /**
   * PATCH /api/auth/me/sponsorships/:id
   */
  public updateMySponsorship = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('El ID de la suscripción es requerido');
      }

      const user = req.user;
      if (!user || !user.id) {
        throw new UnauthorizedError('Token de autenticación requerido');
      }

      const dto = assertValidUpdateMySponsorshipDTO(req.body);
      const result = await this.service.updateMySponsorship(id.trim(), user.id, dto);
      res.status(200).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };
}

export const authController = new AuthController();
