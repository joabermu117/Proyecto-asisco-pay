// src/controllers/contributor-message.controller.ts
import type { Request, Response, NextFunction } from 'express';
import {
  contributorMessageService,
  ContributorMessageService,
} from '../services/contributor-message.service.js';
import {
  assertValidCreateContributorMessageDTO,
  assertValidUpdateMessageStatusDTO,
  type ContributorMessageFilterDTO,
  type UpdateContributorMessageDTO,
} from '../dtos/contributor-message.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError, type ErrorDetail } from '../utils/errors.js';
import { CanalComunicacion, EstadoEnvio } from '../generated/prisma/client.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';

export class ContributorMessageController {
  constructor(
    private readonly service: ContributorMessageService = contributorMessageService
  ) {}

  private extractFilter(req: Request): ContributorMessageFilterDTO {
    const filter: ContributorMessageFilterDTO = {};

    if (typeof req.query['donante_id'] === 'string' && req.query['donante_id'].trim()) {
      filter.donante_id = req.query['donante_id'].trim();
    }
    if (typeof req.query['donacion_id'] === 'string' && req.query['donacion_id'].trim()) {
      filter.donacion_id = req.query['donacion_id'].trim();
    }
    if (typeof req.query['tipo_canal'] === 'string') {
      const upperCanal = req.query['tipo_canal'].trim().toUpperCase();
      if (Object.values(CanalComunicacion).includes(upperCanal as CanalComunicacion)) {
        filter.tipo_canal = upperCanal as CanalComunicacion;
      }
    }
    if (typeof req.query['estado_envio'] === 'string') {
      const upperEstado = req.query['estado_envio'].trim().toUpperCase();
      if (Object.values(EstadoEnvio).includes(upperEstado as EstadoEnvio)) {
        filter.estado_envio = upperEstado as EstadoEnvio;
      }
    }
    if (typeof req.query['asunto_contains'] === 'string' && req.query['asunto_contains'].trim()) {
      filter.asunto_contains = req.query['asunto_contains'].trim();
    }
    if (typeof req.query['search'] === 'string' && req.query['search'].trim()) {
      filter.search = req.query['search'].trim();
    }

    return filter;
  }

  /**
   * Lists contributor messages with optional query filtering
   * (?donante_id=...&donacion_id=...&tipo_canal=...&estado_envio=...&page=...&limit=...).
   * Opt-in pagination: returns { data, meta: { pagination } } when page/limit are provided,
   * otherwise returns full collection array inside data.
   */
  public listMessages = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const pagination = parsePagination(req.query);
      const result = await this.service.getAllMessages(filter, pagination);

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
   * GET /api/messages/stats
   * Aggregates contributor communication counts by delivery status and channel.
   */
  public getStats = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const stats = await this.service.getMessagesStats(filter);
      res.status(200).json(createSuccessResponse(stats));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves a single contributor message by UUID.
   */
  public getMessageById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Message ID parameter is required');
      }

      const message = await this.service.getMessageById(id.trim());
      res.status(200).json(createSuccessResponse(message));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Logs/creates a new contributor message.
   */
  public createMessage = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidCreateContributorMessageDTO(req.body);
      const created = await this.service.createMessage(dto);
      res.status(201).json(createSuccessResponse(created));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Updates an existing contributor message.
   */
  public updateMessage = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Message ID parameter is required');
      }

      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        throw new ValidationError('Request body must be a JSON object');
      }

      const details: ErrorDetail[] = [];
      const dto: UpdateContributorMessageDTO = {};

      if (body['tipo_canal'] !== undefined) {
        const rawCanal =
          typeof body['tipo_canal'] === 'string'
            ? body['tipo_canal'].trim().toUpperCase()
            : '';
        if (!Object.values(CanalComunicacion).includes(rawCanal as CanalComunicacion)) {
          details.push({
            field: 'tipo_canal',
            message: `tipo_canal must be one of: ${Object.values(CanalComunicacion).join(', ')}`,
          });
        } else {
          dto.tipo_canal = rawCanal as CanalComunicacion;
        }
      }

      if (body['asunto'] !== undefined) {
        if (typeof body['asunto'] === 'string' && body['asunto'].trim().length >= 2) {
          dto.asunto = body['asunto'].trim();
        } else {
          details.push({
            field: 'asunto',
            message: 'asunto must be a string with at least 2 characters',
          });
        }
      }

      if (body['cuerpo'] !== undefined) {
        if (typeof body['cuerpo'] === 'string' && body['cuerpo'].trim().length >= 2) {
          dto.cuerpo = body['cuerpo'].trim();
        } else {
          details.push({
            field: 'cuerpo',
            message: 'cuerpo must be a string with at least 2 characters',
          });
        }
      }

      if (body['estado_envio'] !== undefined) {
        const rawEstado =
          typeof body['estado_envio'] === 'string'
            ? body['estado_envio'].trim().toUpperCase()
            : '';
        if (!Object.values(EstadoEnvio).includes(rawEstado as EstadoEnvio)) {
          details.push({
            field: 'estado_envio',
            message: `estado_envio must be one of: ${Object.values(EstadoEnvio).join(', ')}`,
          });
        } else {
          dto.estado_envio = rawEstado as EstadoEnvio;
        }
      }

      if (body['fecha_envio'] !== undefined) {
        if (body['fecha_envio'] === null) {
          dto.fecha_envio = null;
        } else if (!isNaN(Date.parse(String(body['fecha_envio'])))) {
          dto.fecha_envio = String(body['fecha_envio']);
        } else {
          details.push({
            field: 'fecha_envio',
            message: 'fecha_envio must be a valid date string or null',
          });
        }
      }

      if (details.length > 0) {
        throw new ValidationError('Contributor message update validation failed', details);
      }

      const updated = await this.service.updateMessage(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Updates the delivery status (PENDIENTE, ENVIADO, FALLIDO) of a contributor message.
   */
  public updateMessageStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Message ID parameter is required');
      }

      const dto = assertValidUpdateMessageStatusDTO(req.body);
      const updated = await this.service.updateMessageStatus(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Deletes a contributor message by ID.
   */
  public deleteMessage = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Message ID parameter is required');
      }

      const deleted = await this.service.deleteMessage(id.trim());
      res.status(200).json(createSuccessResponse(deleted));
    } catch (err) {
      next(err);
    }
  };

  // Aliases
  public list = this.listMessages;
  public getById = this.getMessageById;
  public create = this.createMessage;
  public update = this.updateMessage;
  public updateStatus = this.updateMessageStatus;
  public delete = this.deleteMessage;
}

export const contributorMessageController = new ContributorMessageController();
