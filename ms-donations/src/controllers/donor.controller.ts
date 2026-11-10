// src/controllers/donor.controller.ts
import type { Request, Response, NextFunction } from 'express';
import {
  donorService,
  DonorService,
  type DonorFilterDTO,
  type UpdateDonorDTO,
} from '../services/donor.service.js';
import { assertValidDonorDTO } from '../dtos/donation.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError, type ErrorDetail } from '../utils/errors.js';
import { TipoPersona, TipoDocumento } from '../generated/prisma/client.js';

import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class DonorController {
  constructor(private readonly service: DonorService = donorService) {}

  private extractFilter(req: Request): DonorFilterDTO {
    const filter: DonorFilterDTO = {};

    if (typeof req.query['search'] === 'string' && req.query['search'].trim()) {
      filter.search = req.query['search'].trim();
    }
    if (typeof req.query['tipo_persona'] === 'string') {
      const upperPersona = req.query['tipo_persona'].trim().toUpperCase();
      if (Object.values(TipoPersona).includes(upperPersona as TipoPersona)) {
        filter.tipo_persona = upperPersona as TipoPersona;
      }
    }
    if (typeof req.query['tipo_documento'] === 'string') {
      const upperDoc = req.query['tipo_documento'].trim().toUpperCase();
      if (Object.values(TipoDocumento).includes(upperDoc as TipoDocumento)) {
        filter.tipo_documento = upperDoc as TipoDocumento;
      }
    }

    return filter;
  }

  /**
   * GET /api/donors
   * Lists donors with historical donations, sponsorships, certificates, and summary metrics.
   * Supports ?search=...&tipo_persona=...&tipo_documento=...&page=...&limit=...
   * Opt-in pagination: returns { data, meta: { pagination } } when page/limit are supplied,
   * otherwise returns full array inside data.
   */
  public listDonors = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const pagination = parsePagination(req.query);
      const result = await this.service.getAllDonors(filter, pagination);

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
   * GET /api/donors/stats
   * Aggregates demographic metrics and active sponsorships count.
   */
  public getStats = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const stats = await this.service.getDonorsStats(filter);
      res.status(200).json(createSuccessResponse(stats));
    } catch (err) {
      next(err);
    }
  };

  /**
   * GET /api/donors/:id
   * Retrieves a single donor with full historical audit trail.
   */
  public getDonorById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Donor ID parameter is required');
      }

      const donor = await this.service.getDonorById(id.trim());
      res.status(200).json(createSuccessResponse(donor));
    } catch (err) {
      next(err);
    }
  };

  /**
   * POST /api/donors
   * Creates or upserts a donor profile.
   */
  public createDonor = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidDonorDTO(req.body, '');
      const created = await this.service.createDonor(dto);
      res.status(201).json(createSuccessResponse(created));
    } catch (err) {
      next(err);
    }
  };

  /**
   * PUT / PATCH /api/donors/:id
   * Updates an existing donor profile.
   */
  public updateDonor = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Donor ID parameter is required');
      }

      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        throw new ValidationError('Request body must be a JSON object');
      }

      const details: ErrorDetail[] = [];
      const dto: UpdateDonorDTO = {};

      if (body['tipo_persona'] !== undefined) {
        const rawPersona =
          typeof body['tipo_persona'] === 'string'
            ? body['tipo_persona'].trim().toUpperCase()
            : '';
        if (!Object.values(TipoPersona).includes(rawPersona as TipoPersona)) {
          details.push({
            field: 'tipo_persona',
            message: "tipo_persona must be either 'NATURAL' or 'JURIDICA'",
          });
        } else {
          dto.tipo_persona = rawPersona as TipoPersona;
        }
      }

      if (body['tipo_documento'] !== undefined) {
        const rawDoc =
          typeof body['tipo_documento'] === 'string'
            ? body['tipo_documento'].trim().toUpperCase()
            : '';
        if (!Object.values(TipoDocumento).includes(rawDoc as TipoDocumento)) {
          details.push({
            field: 'tipo_documento',
            message: `tipo_documento must be one of: ${Object.values(TipoDocumento).join(', ')}`,
          });
        } else {
          dto.tipo_documento = rawDoc as TipoDocumento;
        }
      }

      if (body['numero_documento'] !== undefined) {
        if (
          typeof body['numero_documento'] === 'string' &&
          body['numero_documento'].trim().length >= 4
        ) {
          dto.numero_documento = body['numero_documento'].trim();
        } else {
          details.push({
            field: 'numero_documento',
            message: 'numero_documento must be at least 4 characters',
          });
        }
      }

      if (body['nombre_razon_social'] !== undefined) {
        if (
          typeof body['nombre_razon_social'] === 'string' &&
          body['nombre_razon_social'].trim().length >= 2
        ) {
          dto.nombre_razon_social = body['nombre_razon_social'].trim();
        } else {
          details.push({
            field: 'nombre_razon_social',
            message: 'nombre_razon_social must be at least 2 characters',
          });
        }
      }

      if (body['correo'] !== undefined) {
        if (typeof body['correo'] === 'string' && EMAIL_REGEX.test(body['correo'].trim())) {
          dto.correo = body['correo'].trim().toLowerCase();
        } else {
          details.push({
            field: 'correo',
            message: 'A valid email address is required',
          });
        }
      }

      if (body['celular'] !== undefined) {
        if (body['celular'] === null) {
          dto.celular = null;
        } else if (typeof body['celular'] === 'string') {
          dto.celular = body['celular'].trim() || null;
        }
      }

      if (body['ciudad'] !== undefined) {
        if (body['ciudad'] === null) {
          dto.ciudad = null;
        } else if (typeof body['ciudad'] === 'string') {
          dto.ciudad = body['ciudad'].trim() || null;
        }
      }

      if (details.length > 0) {
        throw new ValidationError('Donor update validation failed', details);
      }

      const updated = await this.service.updateDonor(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * DELETE /api/donors/:id
   * Deletes a donor profile by ID.
   */
  public deleteDonor = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Donor ID parameter is required');
      }

      const deleted = await this.service.deleteDonor(id.trim());
      res.status(200).json(createSuccessResponse(deleted));
    } catch (err) {
      next(err);
    }
  };

  // Aliases
  public list = this.listDonors;
  public getById = this.getDonorById;
  public create = this.createDonor;
  public update = this.updateDonor;
  public delete = this.deleteDonor;
}

export const donorController = new DonorController();
