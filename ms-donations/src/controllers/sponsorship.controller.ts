// src/controllers/sponsorship.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { sponsorshipService, SponsorshipService } from '../services/sponsorship.service.js';
import { assertValidCreateSponsorshipDTO } from '../dtos/sponsorship.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError } from '../utils/errors.js';
import { EstadoSuscripcion } from '../generated/prisma/client.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import type { SponsorshipFilter } from '../services/sponsorship.service.js';

export class SponsorshipController {
  constructor(private readonly service: SponsorshipService = sponsorshipService) {}

  private extractFilter(req: Request): SponsorshipFilter {
    let estadoFilter: EstadoSuscripcion | undefined = undefined;
    if (typeof req.query['estado'] === 'string') {
      const upperEstado = req.query['estado'].trim().toUpperCase();
      if (Object.values(EstadoSuscripcion).includes(upperEstado as EstadoSuscripcion)) {
        estadoFilter = upperEstado as EstadoSuscripcion;
      }
    }

    const donanteId =
      typeof req.query['donante_id'] === 'string' && req.query['donante_id'].trim()
        ? req.query['donante_id'].trim()
        : undefined;

    return {
      ...(estadoFilter ? { estado: estadoFilter } : {}),
      ...(donanteId ? { donante_id: donanteId } : {}),
    };
  }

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
   * Lists sponsorships with optional query filtering (?estado=ACTIVA&donante_id=...&page=...&limit=...).
   * Opt-in pagination: returns { data, meta: { pagination } } when page/limit are provided,
   * otherwise returns full array inside data.
   */
  public listSponsorships = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const pagination = parsePagination(req.query);
      const result = await this.service.getAllSponsorships(filter, pagination);

      if (pagination.isPaginated && 'total' in result) {
        const meta = buildPaginationMeta(result.total, pagination.page, pagination.limit);
        res.status(200).json(createSuccessResponse(result.data, { pagination: meta }));
      } else {
        const list = Array.isArray(result) ? result : result.data;
        res.status(200).json(createSuccessResponse(list));
      }
    } catch (err) {
      next(err);
    }
  };

  /**
   * GET /api/sponsorships/stats
   * Aggregates active sponsorship counts and monthly recurring sums.
   */
  public getStats = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const stats = await this.service.getSponsorshipsStats(filter);
      res.status(200).json(createSuccessResponse(stats));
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
   * Updates sponsorship status (ACTIVA, PAUSADA, CANCELADA).
   */
  public updateSponsorshipStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Sponsorship ID parameter is required');
      }

      const body = req.body as Record<string, unknown>;
      const rawStatus =
        body && typeof body['estado'] === 'string' ? body['estado'].trim().toUpperCase() : '';

      if (!Object.values(EstadoSuscripcion).includes(rawStatus as EstadoSuscripcion)) {
        throw new ValidationError('Invalid sponsorship status', [
          {
            field: 'estado',
            message: `estado is required and must be one of: ${Object.values(EstadoSuscripcion).join(', ')}`,
          },
        ]);
      }

      const updated = await this.service.updateStatus(
        id.trim(),
        rawStatus as EstadoSuscripcion
      );
      res.status(200).json(createSuccessResponse(updated));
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
   * Updates sponsorship fields (cuota_mensual, dia_cobro, estado, frecuencia, token_metodo_pago).
   */
  public updateSponsorship = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Sponsorship ID parameter is required');
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const dto: {
        cuota_mensual?: number | undefined;
        dia_cobro?: number | undefined;
        estado?: EstadoSuscripcion | undefined;
        frecuencia?: 'MENSUAL' | 'ANUAL' | undefined;
        pago_automatico?: boolean | undefined;
        token_metodo_pago?: string | null | undefined;
      } = {};

      if (body['cuota_mensual'] !== undefined) {
        const num = Number(body['cuota_mensual']);
        if (isNaN(num) || num <= 0) {
          throw new BadRequestError('cuota_mensual must be a positive number');
        }
        dto.cuota_mensual = num;
      }

      if (body['dia_cobro'] !== undefined) {
        const day = Number(body['dia_cobro']);
        if (!Number.isInteger(day) || day < 1 || day > 31) {
          throw new BadRequestError('dia_cobro must be an integer between 1 and 31');
        }
        dto.dia_cobro = day;
      }

      if (typeof body['estado'] === 'string') {
        const upperEstado = body['estado'].trim().toUpperCase();
        if (!Object.values(EstadoSuscripcion).includes(upperEstado as EstadoSuscripcion)) {
          throw new BadRequestError(
            `estado must be one of: ${Object.values(EstadoSuscripcion).join(', ')}`
          );
        }
        dto.estado = upperEstado as EstadoSuscripcion;
      }

      if (typeof body['frecuencia'] === 'string') {
        const upperFreq = body['frecuencia'].trim().toUpperCase();
        if (!['MENSUAL', 'ANUAL', 'MONTHLY', 'ANNUAL'].includes(upperFreq)) {
          throw new BadRequestError('frecuencia must be MENSUAL or ANUAL');
        }
        dto.frecuencia =
          upperFreq === 'ANUAL' || upperFreq === 'ANNUAL' ? 'ANUAL' : 'MENSUAL';
      }

      if (body['pago_automatico'] !== undefined && body['pago_automatico'] !== null) {
        if (typeof body['pago_automatico'] === 'boolean') {
          dto.pago_automatico = body['pago_automatico'];
        } else if (typeof body['pago_automatico'] === 'string') {
          dto.pago_automatico = body['pago_automatico'].trim().toLowerCase() === 'true';
        }
      }

      if (body['token_metodo_pago'] !== undefined) {
        dto.token_metodo_pago =
          typeof body['token_metodo_pago'] === 'string' && body['token_metodo_pago'].trim().length > 0
            ? body['token_metodo_pago'].trim()
            : null;
      }

      const updated = await this.service.updateSponsorship(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Tokenizes a payment method (Card or Nequi) or associates a Wompi token/payment_source_id
   * with an existing sponsorship for automatic recurring charges.
   * POST /api/sponsorships/:id/tokenize
   */
  public tokenizePaymentMethod = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Sponsorship ID parameter is required');
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const typeRaw =
        typeof body['type'] === 'string' ? body['type'].trim().toUpperCase() : 'CARD';
      const type: 'CARD' | 'NEQUI' = typeRaw === 'NEQUI' ? 'NEQUI' : 'CARD';

      const cardObj =
        body['card'] && typeof body['card'] === 'object'
          ? (body['card'] as Record<string, unknown>)
          : undefined;

      const updated = await this.service.tokenizeSponsorshipPaymentMethod(
        id.trim(),
        {
          type,
          ...(typeof body['token'] === 'string' ? { token: body['token'] } : {}),
          ...(body['payment_source_id'] !== undefined
            ? { payment_source_id: body['payment_source_id'] as number | string }
            : {}),
          ...(typeof body['customer_email'] === 'string'
            ? { customer_email: body['customer_email'] }
            : {}),
          ...(typeof body['phone_number'] === 'string'
            ? { phone_number: body['phone_number'] }
            : {}),
          ...(typeof body['acceptance_token'] === 'string'
            ? { acceptance_token: body['acceptance_token'] }
            : {}),
          ...(typeof body['accept_personal_data'] === 'string'
            ? { accept_personal_data: body['accept_personal_data'] }
            : {}),
          ...(cardObj
            ? {
                card: {
                  number: String(cardObj['number'] ?? ''),
                  cvc: String(cardObj['cvc'] ?? ''),
                  exp_month: String(cardObj['exp_month'] ?? ''),
                  exp_year: String(cardObj['exp_year'] ?? ''),
                  card_holder: String(cardObj['card_holder'] ?? ''),
                },
              }
            : {}),
        },
        req.user
      );

      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Executes a recurring charge for a single sponsorship via its tokenized Wompi payment source.
   * POST /api/sponsorships/:id/charge
   */
  public chargeSponsorship = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Sponsorship ID parameter is required');
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const force = Boolean(body['force'] ?? req.query['force'] === 'true');
      const installments =
        body['installments'] !== undefined ? Number(body['installments']) : 1;

      const result = await this.service.chargeSponsorship(id.trim(), {
        force,
        installments: !isNaN(installments) && installments >= 1 ? installments : 1,
      });

      res.status(200).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Processes recurring charges for all active sponsorships that are due today
   * according to their dia_cobro and frecuencia (MENSUAL or ANUAL).
   * POST /api/sponsorships/process-due
   */
  public processDueSponsorships = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const force = Boolean(
        body['force'] ??
          body['forceAll'] ??
          (req.query['force'] === 'true' || req.query['forceAll'] === 'true')
      );
      const referenceDate =
        typeof body['referenceDate'] === 'string'
          ? new Date(body['referenceDate'])
          : undefined;

      const summary = await this.service.processDueSponsorshipsBilling({
        ...(referenceDate && !isNaN(referenceDate.getTime()) ? { referenceDate } : {}),
        force,
      });

      res.status(200).json(createSuccessResponse(summary));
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
  public updateStatus = this.updateSponsorshipStatus;
}

export const sponsorshipController = new SponsorshipController();
