// src/controllers/impact-report.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { impactReportService, ImpactReportService } from '../services/impact-report.service.js';
import {
  assertValidCreateImpactReportDTO,
  type ImpactReportFilterDTO,
  type UpdateImpactReportDTO,
} from '../dtos/impact-report.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError, type ErrorDetail } from '../utils/errors.js';

export class ImpactReportController {
  constructor(private readonly service: ImpactReportService = impactReportService) {}

  /**
   * Lists impact reports with optional filtering by initiative ID (?iniciativa_id=...).
   */
  public listImpactReports = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter: ImpactReportFilterDTO = {};
      if (typeof req.query['iniciativa_id'] === 'string' && req.query['iniciativa_id'].trim()) {
        filter.iniciativa_id = req.query['iniciativa_id'].trim();
      }

      const reports = await this.service.getAllImpactReports(filter);
      res.status(200).json(createSuccessResponse(reports));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves a single impact report by ID.
   */
  public getImpactReportById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Impact report ID parameter is required');
      }

      const report = await this.service.getImpactReportById(id.trim());
      res.status(200).json(createSuccessResponse(report));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Creates a new impact report.
   */
  public createImpactReport = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidCreateImpactReportDTO(req.body);
      const created = await this.service.createImpactReport(dto);
      res.status(201).json(createSuccessResponse(created));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Updates an existing impact report.
   */
  public updateImpactReport = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Impact report ID parameter is required');
      }

      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        throw new ValidationError('Request body must be a JSON object');
      }

      const details: ErrorDetail[] = [];
      const dto: UpdateImpactReportDTO = {};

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

      if (body['resumen'] !== undefined) {
        if (typeof body['resumen'] === 'string' && body['resumen'].trim().length >= 5) {
          dto.resumen = body['resumen'].trim();
        } else {
          details.push({
            field: 'resumen',
            message: 'resumen must be a string with at least 5 characters',
          });
        }
      }

      if (body['fecha_publicacion'] !== undefined && body['fecha_publicacion'] !== null) {
        if (!isNaN(Date.parse(String(body['fecha_publicacion'])))) {
          dto.fecha_publicacion = String(body['fecha_publicacion']);
        } else {
          details.push({
            field: 'fecha_publicacion',
            message: 'fecha_publicacion must be a valid date string',
          });
        }
      }

      if (details.length > 0) {
        throw new ValidationError('Impact report update validation failed', details);
      }

      const updated = await this.service.updateImpactReport(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Deletes an impact report by ID.
   */
  public deleteImpactReport = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Impact report ID parameter is required');
      }

      const deleted = await this.service.deleteImpactReport(id.trim());
      res.status(200).json(createSuccessResponse(deleted));
    } catch (err) {
      next(err);
    }
  };

  // Aliases
  public list = this.listImpactReports;
  public getById = this.getImpactReportById;
  public create = this.createImpactReport;
  public update = this.updateImpactReport;
  public delete = this.deleteImpactReport;
}

export const impactReportController = new ImpactReportController();
