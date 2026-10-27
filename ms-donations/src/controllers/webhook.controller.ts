// src/controllers/webhook.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { donationService, DonationService } from '../services/donation.service.js';
import { wompiService, WompiService } from '../services/wompi.service.js';
import { assertValidWompiWebhookEvent } from '../dtos/webhook.dto.js';
import { UnauthorizedError } from '../utils/errors.js';

export class WebhookController {
  constructor(
    private readonly service: DonationService = donationService,
    private readonly wompi: WompiService = wompiService
  ) {}

  /**
   * Processes Wompi webhook callback events.
   * Performs structural assertion, timing-safe checksum verification, and idempotent state mutation.
   */
  public handleWompiWebhook = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // 1. Structural schema validation
      const event = assertValidWompiWebhookEvent(req.body);

      // 2. Cryptographic signature and checksum verification
      if (!event.signature || !this.wompi.verifyWebhookSignature(event)) {
        throw new UnauthorizedError('Invalid or missing Wompi webhook signature');
      }

      // 3. Domain business processing (idempotent atomic mutation)
      const result = await this.service.processWompiWebhook(event);

      // 4. Structured HTTP response conforming to dispatch specification
      const responseMessage = result.idempotentSkip
        ? 'Webhook already processed'
        : 'Webhook processed successfully';

      res.status(200).json({
        success: true,
        message: responseMessage,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  };

  // Alias for spec conformance
  public handle = this.handleWompiWebhook;
}

export const webhookController = new WebhookController();
