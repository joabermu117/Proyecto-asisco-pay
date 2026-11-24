// src/controllers/donation.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { donationService, DonationService } from '../services/donation.service.js';
import { assertValidCreateDonationDTO } from '../dtos/donation.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError } from '../utils/errors.js';
import {
  EstadoTransaccion,
  EstadoEntrega,
  TipoDonacion,
} from '../generated/prisma/client.js';

import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import type { DonationFilter } from '../services/donation.service.js';

export class DonationController {
  constructor(private readonly service: DonationService = donationService) {}

  private extractFilter(req: Request): DonationFilter {
    const filter: DonationFilter = {};

    if (typeof req.query['donante_id'] === 'string' && req.query['donante_id'].trim()) {
      filter.donante_id = req.query['donante_id'].trim();
    }
    if (typeof req.query['iniciativa_id'] === 'string' && req.query['iniciativa_id'].trim()) {
      filter.iniciativa_id = req.query['iniciativa_id'].trim();
    }
    if (typeof req.query['suscripcion_id'] === 'string' && req.query['suscripcion_id'].trim()) {
      filter.suscripcion_id = req.query['suscripcion_id'].trim();
    }
    if (typeof req.query['tipo'] === 'string') {
      const parts = req.query['tipo']
        .split(',')
        .map((t) => t.trim().toUpperCase())
        .filter((t): t is TipoDonacion =>
          Object.values(TipoDonacion).includes(t as TipoDonacion)
        );
      if (parts.length === 1) {
        filter.tipo = parts[0];
      } else if (parts.length > 1) {
        filter.tipo = parts;
      }
    } else if (Array.isArray(req.query['tipo'])) {
      const parts = req.query['tipo']
        .map((t) => (typeof t === 'string' ? t.trim().toUpperCase() : ''))
        .filter((t): t is TipoDonacion =>
          Object.values(TipoDonacion).includes(t as TipoDonacion)
        );
      if (parts.length === 1) {
        filter.tipo = parts[0];
      } else if (parts.length > 1) {
        filter.tipo = parts;
      }
    }
    if (typeof req.query['estado_transaccion'] === 'string') {
      const upperTx = req.query['estado_transaccion'].trim().toUpperCase();
      if (Object.values(EstadoTransaccion).includes(upperTx as EstadoTransaccion)) {
        filter.estado_transaccion = upperTx as EstadoTransaccion;
      }
    }
    if (typeof req.query['estado_entrega'] === 'string') {
      const upperDel = req.query['estado_entrega'].trim().toUpperCase();
      if (Object.values(EstadoEntrega).includes(upperDel as EstadoEntrega)) {
        filter.estado_entrega = upperDel as EstadoEntrega;
      }
    }
    if (typeof req.query['search'] === 'string' && req.query['search'].trim()) {
      filter.search = req.query['search'].trim();
    }

    return filter;
  }

  /**
   * Lists donations with optional query filters:
   * ?donante_id=...&iniciativa_id=...&suscripcion_id=...&tipo=...&estado_transaccion=...&estado_entrega=...&search=...&page=...&limit=...
   * Opt-in pagination: returns { data, meta: { pagination } } when page/limit are provided,
   * otherwise returns full collection array inside data without meta.pagination.
   */
  public listDonations = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const pagination = parsePagination(req.query);
      const result = await this.service.getAllDonations(filter, pagination);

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
   * GET /api/donations/stats
   * Aggregation endpoint for total donations, financial sum, and distribution metrics.
   */
  public getStats = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const stats = await this.service.getDonationsStats(filter);
      res.status(200).json(createSuccessResponse(stats));
    } catch (err) {
      next(err);
    }
  };

  /**
   * GET /api/donations/public-impact
   * Public endpoint returning aggregated, non-sensitive impact metrics for the landing page.
   */
  public getPublicImpact = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const impact = await this.service.getPublicImpact();
      res.status(200).json(createSuccessResponse(impact));
    } catch (err) {
      next(err);
    }
  };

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
   * Generates a signed Wompi checkout session (reference + SHA-256 signature)
   * WITHOUT creating any record in the database.
   * POST /api/donations/checkout-session
   */
  public createCheckoutSession = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const monto = Number(body['monto']);
      if (isNaN(monto) || monto <= 0) {
        throw new BadRequestError('A valid positive donation amount (monto) is required');
      }

      const rawTipo =
        typeof body['tipo'] === 'string' ? body['tipo'].trim().toUpperCase() : 'MONETARIA';
      const tipo =
        rawTipo === 'RECURRENTE_PADRINO' ? 'RECURRENTE_PADRINO' : 'MONETARIA';

      const rawFreq =
        typeof body['frecuencia'] === 'string'
          ? body['frecuencia'].trim().toUpperCase()
          : '';
      const frecuencia: 'MENSUAL' | 'ANUAL' | undefined =
        tipo === 'RECURRENTE_PADRINO'
          ? rawFreq === 'ANUAL' || rawFreq === 'ANNUAL'
            ? 'ANUAL'
            : 'MENSUAL'
          : undefined;

      const requiereCertificado =
        typeof body['requiere_certificado'] === 'boolean'
          ? body['requiere_certificado']
          : true;

      const redirectUrl =
        typeof body['redirectUrl'] === 'string' && body['redirectUrl'].trim()
          ? body['redirectUrl'].trim()
          : undefined;

      const pagoAutomatico =
        tipo === 'RECURRENTE_PADRINO' && body['pago_automatico'] === true;

      const session = this.service.prepareCheckoutSession({
        monto,
        tipo,
        frecuencia,
        pago_automatico: pagoAutomatico,
        requiere_certificado: requiereCertificado,
        redirectUrl,
      });

      res.status(200).json(createSuccessResponse(session));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves donation by unique Wompi transaction reference.
   * Returns HTTP 200 with full donation details, donor, and certificates.
   * If ?sync=true is passed, verifies pending status against Wompi API first.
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

      const shouldSync = req.query['sync'] === 'true';
      const txId =
        typeof req.query['transactionId'] === 'string' && req.query['transactionId'].trim()
          ? req.query['transactionId'].trim()
          : undefined;

      const donation = shouldSync
        ? await this.service.syncDonationWithWompi({
            reference: reference.trim(),
            transactionId: txId,
          })
        : await this.service.getDonationByReference(reference.trim());

      const responsePayload = {
        ...donation,
        previousDonationsCount: donation.previousDonationsCount ?? 0,
        isReturningDonor: donation.isReturningDonor ?? false,
        hasSecurityAccount: donation.hasSecurityAccount ?? false,
      };

      res.status(200).json(createSuccessResponse(responsePayload));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Synchronizes and verifies a donation transaction directly with Wompi API
   * by Wompi transaction ID (?id=... from redirect-url) and/or internal reference.
   * POST /api/donations/wompi/sync
   */
  public syncWompiTransaction = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const transactionId =
        typeof body['transactionId'] === 'string' && body['transactionId'].trim()
          ? body['transactionId'].trim()
          : typeof req.query['transactionId'] === 'string' && req.query['transactionId'].trim()
          ? req.query['transactionId'].trim()
          : undefined;

      const reference =
        typeof body['reference'] === 'string' && body['reference'].trim()
          ? body['reference'].trim()
          : typeof req.query['reference'] === 'string' && req.query['reference'].trim()
          ? req.query['reference'].trim()
          : undefined;

      const donation = await this.service.syncDonationWithWompi({
        transactionId,
        reference,
      });

      res.status(200).json(createSuccessResponse(donation));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Verifies and retrieves a donation by its Wompi transaction ID.
   * GET /api/donations/wompi/transaction/:transactionId
   */
  public getByWompiTransactionId = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const transactionId = req.params['transactionId'];
      if (!transactionId || typeof transactionId !== 'string' || transactionId.trim().length === 0) {
        throw new BadRequestError('Wompi transactionId parameter is required');
      }

      const donation = await this.service.syncDonationWithWompi({
        transactionId: transactionId.trim(),
      });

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

  /**
   * Updates the delivery status (estado_entrega) of an in-kind (EN_ESPECIE) donation.
   */
  public updateDeliveryStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Donation ID parameter is required');
      }

      const body = req.body as Record<string, unknown>;
      const rawStatus =
        body && typeof body['estado_entrega'] === 'string'
          ? body['estado_entrega'].trim().toUpperCase()
          : '';

      if (!Object.values(EstadoEntrega).includes(rawStatus as EstadoEntrega)) {
        throw new ValidationError('Invalid delivery status', [
          {
            field: 'estado_entrega',
            message: `estado_entrega is required and must be one of: ${Object.values(EstadoEntrega).join(', ')}`,
          },
        ]);
      }

      const updated = await this.service.updateDeliveryStatus(
        id.trim(),
        rawStatus as EstadoEntrega
      );
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * PROVISIONAL SANDBOX ENDPOINT (Pre-Wompi Credentials):
   * POST /api/donations/ref/:reference/simulate-wompi
   * Allows manual UI switch between PENDING, APPROVED, and DECLINED to test certificate generation.
   */
  public simulateWompiStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const reference = req.params['reference'];
      if (!reference || typeof reference !== 'string' || reference.trim().length === 0) {
        throw new BadRequestError('Donation reference parameter is required');
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawStatus =
        typeof body['status'] === 'string' ? body['status'].trim().toUpperCase() : 'APPROVED';

      if (rawStatus !== 'APPROVED' && rawStatus !== 'DECLINED' && rawStatus !== 'PENDING') {
        throw new ValidationError('Invalid simulated Wompi status', [
          {
            field: 'status',
            message: "status must be one of: 'PENDING', 'APPROVED', 'DECLINED'",
          },
        ]);
      }

      const paymentMethod =
        typeof body['payment_method_type'] === 'string' && body['payment_method_type'].trim()
          ? body['payment_method_type'].trim()
          : 'PSE';

      const updatedDonation = await this.service.simulateGatewayTransition(
        reference.trim(),
        rawStatus as 'APPROVED' | 'DECLINED' | 'PENDING',
        paymentMethod
      );

      res.status(200).json(createSuccessResponse(updatedDonation));
    } catch (err) {
      next(err);
    }
  };

  /**
   * PUT / PATCH /api/donations/:id
   * Updates an existing donation record.
   */
  public updateDonation = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Donation ID parameter is required');
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const dto: {
        monto?: number | null | undefined;
        descripcion_especie?: string | null | undefined;
        estado_transaccion?: EstadoTransaccion | undefined;
        estado_entrega?: EstadoEntrega | null | undefined;
        requiere_certificado?: boolean | undefined;
        medio_pago?: string | null | undefined;
      } = {};

      if (body['monto'] !== undefined) {
        if (body['monto'] === null) {
          dto.monto = null;
        } else {
          const num = Number(body['monto']);
          if (isNaN(num) || num < 0) {
            throw new BadRequestError('monto must be a valid non-negative number');
          }
          dto.monto = num;
        }
      }

      if (body['descripcion_especie'] !== undefined) {
        dto.descripcion_especie =
          typeof body['descripcion_especie'] === 'string'
            ? body['descripcion_especie'].trim()
            : null;
      }

      if (typeof body['estado_transaccion'] === 'string') {
        const upperTx = body['estado_transaccion'].trim().toUpperCase();
        if (!Object.values(EstadoTransaccion).includes(upperTx as EstadoTransaccion)) {
          throw new BadRequestError(
            `estado_transaccion must be one of: ${Object.values(EstadoTransaccion).join(', ')}`
          );
        }
        dto.estado_transaccion = upperTx as EstadoTransaccion;
      }

      if (body['estado_entrega'] !== undefined) {
        if (body['estado_entrega'] === null) {
          dto.estado_entrega = null;
        } else if (typeof body['estado_entrega'] === 'string') {
          const upperDel = body['estado_entrega'].trim().toUpperCase();
          if (!Object.values(EstadoEntrega).includes(upperDel as EstadoEntrega)) {
            throw new BadRequestError(
              `estado_entrega must be one of: ${Object.values(EstadoEntrega).join(', ')}`
            );
          }
          dto.estado_entrega = upperDel as EstadoEntrega;
        }
      }

      if (typeof body['requiere_certificado'] === 'boolean') {
        dto.requiere_certificado = body['requiere_certificado'];
      }

      if (body['medio_pago'] !== undefined) {
        dto.medio_pago =
          typeof body['medio_pago'] === 'string' && body['medio_pago'].trim()
            ? body['medio_pago'].trim()
            : null;
      }

      const updated = await this.service.updateDonation(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * DELETE /api/donations/:id
   * Deletes a donation by ID.
   */
  public deleteDonation = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Donation ID parameter is required');
      }

      const deleted = await this.service.deleteDonation(id.trim());
      res.status(200).json(createSuccessResponse(deleted));
    } catch (err) {
      next(err);
    }
  };

  // Aliases for spec conformance
  public list = this.listDonations;
  public create = this.createDonation;
  public getByReference = this.getDonationByReference;
  public getById = this.getDonationById;
  public update = this.updateDonation;
  public delete = this.deleteDonation;
}

export const donationController = new DonationController();
