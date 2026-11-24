// src/controllers/evidence.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { evidenceService, EvidenceService } from '../services/evidence.service.js';
import {
  assertValidCreateEvidenceDTO,
  assertValidCreateEvidencePhotoInputDTO,
  validateCreateEvidencePhotoInputDTO,
  type EvidenceFilterDTO,
  type UpdateEvidenceDTO,
} from '../dtos/evidence.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError, type ErrorDetail } from '../utils/errors.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';

export class EvidenceController {
  constructor(private readonly service: EvidenceService = evidenceService) {}

  private extractFilter(req: Request): EvidenceFilterDTO {
    const filter: EvidenceFilterDTO = {};
    if (
      typeof req.query['reporte_impacto_id'] === 'string' &&
      req.query['reporte_impacto_id'].trim()
    ) {
      filter.reporte_impacto_id = req.query['reporte_impacto_id'].trim();
    }
    if (typeof req.query['search'] === 'string' && req.query['search'].trim()) {
      filter.search = req.query['search'].trim();
    }
    return filter;
  }

  /**
   * Lists evidences with optional filtering by impact report ID (?reporte_impacto_id=...), search (?search=...), or pagination (?page=...&limit=...).
   * Opt-in pagination: returns { data, meta: { pagination } } when page/limit are provided,
   * otherwise returns full collection array inside data.
   */
  public listEvidences = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const pagination = parsePagination(req.query);
      const result = await this.service.getAllEvidences(filter, pagination);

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
   * GET /api/evidences/stats
   * Aggregates total evidences and associated photos.
   */
  public getStats = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const stats = await this.service.getEvidencesStats(filter);
      res.status(200).json(createSuccessResponse(stats));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves a single evidence record by ID.
   */
  public getEvidenceById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Evidence ID parameter is required');
      }

      const evidence = await this.service.getEvidenceById(id.trim());
      res.status(200).json(createSuccessResponse(evidence));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Creates a new evidence record (and optional initial photos).
   */
  public createEvidence = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidCreateEvidenceDTO(req.body);
      const created = await this.service.createEvidence(dto);
      res.status(201).json(createSuccessResponse(created));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Updates an existing evidence record (including descripcion, fecha_registro, and optional photo replacement).
   */
  public updateEvidence = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Evidence ID parameter is required');
      }

      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        throw new ValidationError('Request body must be a JSON object');
      }

      const details: ErrorDetail[] = [];
      const dto: UpdateEvidenceDTO = {};

      if (body['descripcion'] !== undefined && body['descripcion'] !== null) {
        if (typeof body['descripcion'] === 'string' && body['descripcion'].trim().length >= 3) {
          dto.descripcion = body['descripcion'].trim();
        } else {
          details.push({
            field: 'descripcion',
            message: 'descripcion must be a string with at least 3 characters',
          });
        }
      }

      if (body['fecha_registro'] !== undefined && body['fecha_registro'] !== null) {
        if (!isNaN(Date.parse(String(body['fecha_registro'])))) {
          dto.fecha_registro = String(body['fecha_registro']);
        } else {
          details.push({
            field: 'fecha_registro',
            message: 'fecha_registro must be a valid date string',
          });
        }
      }

      // Support replacing photos via photos array or top-level url_foto / file_base64
      if (Array.isArray(body['photos'])) {
        dto.photos = [];
        body['photos'].forEach((item, index) => {
          const check = validateCreateEvidencePhotoInputDTO(item, `photos[${index}]`);
          if (!check.isValid || !check.value) {
            if (check.details) details.push(...check.details);
          } else {
            dto.photos?.push(check.value);
          }
        });
      } else if (body['url_foto'] || body['file_base64']) {
        const check = validateCreateEvidencePhotoInputDTO({
          url_foto: body['url_foto'],
          file_base64: body['file_base64'],
          file_name: body['file_name'],
          content_type: body['content_type'],
          caption: body['caption'],
        });
        if (!check.isValid || !check.value) {
          if (check.details) details.push(...check.details);
        } else {
          dto.photos = [check.value];
        }
      }

      if (details.length > 0) {
        throw new ValidationError('Evidence update validation failed', details);
      }

      const updated = await this.service.updateEvidence(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Deletes an evidence record by ID.
   */
  public deleteEvidence = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Evidence ID parameter is required');
      }

      const deleted = await this.service.deleteEvidence(id.trim());
      res.status(200).json(createSuccessResponse(deleted));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Lists all photos for a specific evidence record.
   */
  public listEvidencePhotos = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Evidence ID parameter is required');
      }

      const photos = await this.service.getPhotosByEvidenceId(id.trim());
      res.status(200).json(createSuccessResponse(photos));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Adds a new photo to an evidence record.
   */
  public addEvidencePhoto = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Evidence ID parameter is required');
      }

      const dto = assertValidCreateEvidencePhotoInputDTO(req.body);
      const photo = await this.service.addPhotoToEvidence(id.trim(), dto);
      res.status(201).json(createSuccessResponse(photo));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Deletes an evidence photo by photo ID.
   */
  public deleteEvidencePhoto = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const photoId = req.params['photoId'];
      if (!photoId || typeof photoId !== 'string' || photoId.trim().length === 0) {
        throw new BadRequestError('Photo ID parameter is required');
      }

      const deleted = await this.service.deleteEvidencePhoto(photoId.trim());
      res.status(200).json(createSuccessResponse(deleted));
    } catch (err) {
      next(err);
    }
  };

  // Aliases
  public list = this.listEvidences;
  public getById = this.getEvidenceById;
  public create = this.createEvidence;
  public update = this.updateEvidence;
  public delete = this.deleteEvidence;
}

export const evidenceController = new EvidenceController();
