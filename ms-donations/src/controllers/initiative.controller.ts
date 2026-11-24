// src/controllers/initiative.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { initiativeService, InitiativeService } from '../services/initiative.service.js';
import type { CreateInitiativeDTO, UpdateInitiativeDTO } from '../dtos/initiative.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError, type ErrorDetail } from '../utils/errors.js';
import { EstadoIniciativa } from '../generated/prisma/client.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';

export class InitiativeController {
  constructor(private readonly service: InitiativeService = initiativeService) {}

  /**
   * Lists all fundraising initiatives with progress and count aggregates.
   * Supports optional query filtering by status (?estado=ACTIVA) and pagination (?page=...&limit=...).
   * Opt-in pagination: returns { data, meta: { pagination } } when page/limit are provided,
   * otherwise returns full collection array inside data.
   */
  public listInitiatives = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const rawEstado = req.query['estado'];
      let estadoFilter: EstadoIniciativa | undefined = undefined;

      if (rawEstado && typeof rawEstado === 'string') {
        const uppercaseStatus = rawEstado.toUpperCase();
        if (Object.values(EstadoIniciativa).includes(uppercaseStatus as EstadoIniciativa)) {
          estadoFilter = uppercaseStatus as EstadoIniciativa;
        }
      }

      const pagination = parsePagination(req.query);
      const result = await this.service.getAllInitiatives(
        estadoFilter ? { estado: estadoFilter } : undefined,
        pagination
      );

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
   * GET /api/initiatives/stats
   * Aggregates fundraising campaign statistics across initiatives.
   */
  public getStats = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const stats = await this.service.getInitiativesStats();
      res.status(200).json(createSuccessResponse(stats));
    } catch (err) {
      next(err);
    }
  };

  /**
   * GET /api/initiatives/summary
   * Resumen público agregado en PostgreSQL de las iniciativas ACTIVAS (meta y recaudo).
   */
  public getActiveSummary = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const summary = await this.service.getActiveSummary();
      res.status(200).json(createSuccessResponse(summary));
    } catch (err) {
      next(err);
    }
  };
  /**
   * Retrieves single initiative by ID with impact reports, evidences, and photos.
   */
  public getInitiativeById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Initiative ID parameter is required');
      }

      const initiative = await this.service.getInitiativeById(id.trim());
      res.status(200).json(createSuccessResponse(initiative));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Creates a new fundraising initiative campaign.
   */
  public createInitiative = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;
      const details: ErrorDetail[] = [];

      if (!body || typeof body !== 'object') {
        throw new ValidationError('Request body must be a JSON object');
      }

      if (typeof body['titulo'] !== 'string' || body['titulo'].trim().length < 3) {
        details.push({ field: 'titulo', message: 'titulo is required and must have at least 3 characters' });
      }

      if (typeof body['objetivo'] !== 'string' || body['objetivo'].trim().length < 5) {
        details.push({ field: 'objetivo', message: 'objetivo is required and must have at least 5 characters' });
      }

      const meta = body['meta_monto'];
      if (typeof meta !== 'number' || isNaN(meta) || meta <= 0) {
        details.push({ field: 'meta_monto', message: 'meta_monto must be a positive number greater than 0' });
      }

      const fechaInicio = body['fecha_inicio'];
      if (!fechaInicio || isNaN(Date.parse(String(fechaInicio)))) {
        details.push({ field: 'fecha_inicio', message: 'Valid fecha_inicio date string is required' });
      }

      const fechaFin = body['fecha_fin'];
      if (fechaFin !== undefined && fechaFin !== null && isNaN(Date.parse(String(fechaFin)))) {
        details.push({ field: 'fecha_fin', message: 'fecha_fin must be a valid date string if provided' });
      }

      let estado: EstadoIniciativa | undefined = undefined;
      if (body['estado'] !== undefined) {
        const rawEstado =
          typeof body['estado'] === 'string' ? body['estado'].trim().toUpperCase() : '';
        if (Object.values(EstadoIniciativa).includes(rawEstado as EstadoIniciativa)) {
          estado = rawEstado as EstadoIniciativa;
        } else {
          details.push({
            field: 'estado',
            message: `estado must be one of: ${Object.values(EstadoIniciativa).join(', ')}`,
          });
        }
      }

      if (details.length > 0) {
        throw new ValidationError('Initiative validation failed', details);
      }

      const dto: CreateInitiativeDTO = {
        titulo: (body['titulo'] as string).trim(),
        objetivo: (body['objetivo'] as string).trim(),
        meta_monto: meta as number,
        fecha_inicio: String(fechaInicio),
        fecha_fin: fechaFin ? String(fechaFin) : null,
        ...(estado ? { estado } : {}),
      };

      const created = await this.service.createInitiative(dto);
      res.status(201).json(createSuccessResponse(created));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Updates an existing fundraising initiative.
   */
  public updateInitiative = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Initiative ID parameter is required');
      }

      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        throw new ValidationError('Request body must be a JSON object');
      }

      const details: ErrorDetail[] = [];
      const dto: UpdateInitiativeDTO = {};

      if (body['titulo'] !== undefined) {
        if (typeof body['titulo'] === 'string' && body['titulo'].trim().length >= 3) {
          dto.titulo = body['titulo'].trim();
        } else {
          details.push({
            field: 'titulo',
            message: 'titulo must be a string with at least 3 characters',
          });
        }
      }

      if (body['objetivo'] !== undefined) {
        if (typeof body['objetivo'] === 'string' && body['objetivo'].trim().length >= 5) {
          dto.objetivo = body['objetivo'].trim();
        } else {
          details.push({
            field: 'objetivo',
            message: 'objetivo must be a string with at least 5 characters',
          });
        }
      }

      if (body['meta_monto'] !== undefined) {
        const meta = body['meta_monto'];
        if (typeof meta === 'number' && !isNaN(meta) && meta > 0) {
          dto.meta_monto = meta;
        } else {
          details.push({
            field: 'meta_monto',
            message: 'meta_monto must be a positive number greater than 0',
          });
        }
      }

      if (body['fecha_inicio'] !== undefined) {
        if (!isNaN(Date.parse(String(body['fecha_inicio'])))) {
          dto.fecha_inicio = String(body['fecha_inicio']);
        } else {
          details.push({
            field: 'fecha_inicio',
            message: 'fecha_inicio must be a valid date string',
          });
        }
      }

      if (body['fecha_fin'] !== undefined) {
        if (body['fecha_fin'] === null) {
          dto.fecha_fin = null;
        } else if (!isNaN(Date.parse(String(body['fecha_fin'])))) {
          dto.fecha_fin = String(body['fecha_fin']);
        } else {
          details.push({
            field: 'fecha_fin',
            message: 'fecha_fin must be a valid date string or null',
          });
        }
      }

      if (body['estado'] !== undefined) {
        const rawEstado =
          typeof body['estado'] === 'string' ? body['estado'].trim().toUpperCase() : '';
        if (Object.values(EstadoIniciativa).includes(rawEstado as EstadoIniciativa)) {
          dto.estado = rawEstado as EstadoIniciativa;
        } else {
          details.push({
            field: 'estado',
            message: `estado must be one of: ${Object.values(EstadoIniciativa).join(', ')}`,
          });
        }
      }

      if (details.length > 0) {
        throw new ValidationError('Initiative update validation failed', details);
      }

      const updated = await this.service.updateInitiative(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Deletes a fundraising initiative by ID.
   */
  public deleteInitiative = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Initiative ID parameter is required');
      }

      const deleted = await this.service.deleteInitiative(id.trim());
      res.status(200).json(createSuccessResponse(deleted));
    } catch (err) {
      next(err);
    }
  };

  // Aliases for spec conformance
  public list = this.listInitiatives;
  public getById = this.getInitiativeById;
  public create = this.createInitiative;
  public update = this.updateInitiative;
  public delete = this.deleteInitiative;
}

export const initiativeController = new InitiativeController();
