// src/controllers/sponsorship.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { sponsorshipService, SponsorshipService } from '../services/sponsorship.service.js';
import { assertValidCreateSponsorshipDTO } from '../dtos/sponsorship.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError } from '../utils/errors.js';

export class SponsorshipController {
  constructor(private readonly service: SponsorshipService = sponsorshipService) {}

  /**
   * Registers a new Plan Padrino recurring sponsorship.
   * Returns HTTP 201 with persisted sponsorship and linked donor record.
   */
  public createSponsorship = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const validatedDTO = assertValidCreateSponsorshipDTO(req.body);
      const result = await this.service.createSponsorship(validatedDTO);
      res.status(201).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves single sponsorship details by primary key UUID.
   */
  public getSponsorshipById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Sponsorship ID parameter is required');
      }

      const sponsorship = await this.service.getSponsorshipById(id.trim());
      res.status(200).json(createSuccessResponse(sponsorship));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Cancels an active sponsorship and records termination timestamp.
   */
  public cancelSponsorship = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Sponsorship ID parameter is required');
      }

      const cancelled = await this.service.cancelSponsorship(id.trim());
      res.status(200).json(createSuccessResponse(cancelled));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Lists all active sponsorships for batch/recurring billing processing.
   */
  public listActiveSponsorships = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const sponsorships = await this.service.listActiveSponsorships();
      res.status(200).json(createSuccessResponse(sponsorships));
    } catch (err) {
      next(err);
    }
  };

  // Aliases for spec conformance
  public create = this.createSponsorship;
  public getById = this.getSponsorshipById;
  public cancel = this.cancelSponsorship;
  public list = this.listActiveSponsorships;
}

export const sponsorshipController = new SponsorshipController();
