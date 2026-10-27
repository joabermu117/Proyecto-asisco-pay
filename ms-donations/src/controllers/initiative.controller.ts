// src/controllers/initiative.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { initiativeService, InitiativeService } from '../services/initiative.service.js';
import type { CreateInitiativeDTO } from '../dtos/initiative.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError, type ErrorDetail } from '../utils/errors.js';
import { EstadoIniciativa } from '../generated/prisma/client.js';

export class InitiativeController {
  constructor(private readonly service: InitiativeService = initiativeService) {}

  /**
   * Lists all fundraising initiatives with progress and count aggregates.
   * Supports optional query filtering by status (?estado=ACTIVA).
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

      const initiatives = await this.service.getAllInitiatives(
        estadoFilter ? { estado: estadoFilter } : undefined
      );
      res.status(200).json(createSuccessResponse(initiatives));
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

      if (details.length > 0) {
        throw new ValidationError('Initiative validation failed', details);
      }

      const dto: CreateInitiativeDTO = {
        titulo: (body['titulo'] as string).trim(),
        objetivo: (body['objetivo'] as string).trim(),
        meta_monto: meta as number,
        fecha_inicio: String(fechaInicio),
        fecha_fin: fechaFin ? String(fechaFin) : null,
      };

      const created = await this.service.createInitiative(dto);
      res.status(201).json(createSuccessResponse(created));
    } catch (err) {
      next(err);
    }
  };

  // Aliases for spec conformance
  public list = this.listInitiatives;
  public getById = this.getInitiativeById;
  public create = this.createInitiative;
}

export const initiativeController = new InitiativeController();
