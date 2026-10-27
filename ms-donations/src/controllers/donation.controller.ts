// src/controllers/donation.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { donationService, DonationService } from '../services/donation.service.js';
import { assertValidCreateDonationDTO } from '../dtos/donation.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError } from '../utils/errors.js';

export class DonationController {
  constructor(private readonly service: DonationService = donationService) {}

  /**
   * Handles donation creation requests (Monetary, In-Kind, Sponsorship).
   * Validates DTO, invokes DonationService, and returns HTTP 201 with creation payload.
   */
  public createDonation = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const validatedDTO = assertValidCreateDonationDTO(req.body);
      const result = await this.service.createDonation(validatedDTO);
      res.status(201).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves donation by unique Wompi transaction reference.
   * Returns HTTP 200 with full donation details, donor, and certificates.
   */
  public getDonationByReference = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const reference = req.params['reference'];
      if (!reference || typeof reference !== 'string' || reference.trim().length === 0) {
        throw new BadRequestError('Donation reference parameter is required');
      }

      const donation = await this.service.getDonationByReference(reference.trim());
      res.status(200).json(createSuccessResponse(donation));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves donation by primary key UUID.
   * Returns HTTP 200 with donation details or 404 if not found.
   */
  public getDonationById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Donation ID parameter is required');
      }

      const donation = await this.service.getDonationById(id.trim());
      res.status(200).json(createSuccessResponse(donation));
    } catch (err) {
      next(err);
    }
  };

  // Aliases for spec conformance
  public create = this.createDonation;
  public getByReference = this.getDonationByReference;
  public getById = this.getDonationById;
}

export const donationController = new DonationController();
