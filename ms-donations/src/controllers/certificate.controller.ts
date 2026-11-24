// src/controllers/certificate.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { certificateService, CertificateService } from '../services/certificate.service.js';
import {
  assertValidCreateCertificateDTO,
  assertValidSignCertificateDTO,
  assertValidSignersConfigDTO,
  type CertificateFilterDTO,
  type UpdateCertificateDTO,
} from '../dtos/certificate.dto.js';
import { createSuccessResponse } from '../dtos/common.dto.js';
import { BadRequestError, ValidationError, type ErrorDetail } from '../utils/errors.js';
import { TipoCertificado } from '../generated/prisma/client.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';

export class CertificateController {
  constructor(private readonly service: CertificateService = certificateService) {}

  /**
   * GET /api/certificates/signers-config
   * Retrieves the persistent institutional signers configuration from PostgreSQL.
   */
  public getSignersConfig = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const config = await this.service.getSignersConfig();
      res.status(200).json(createSuccessResponse(config));
    } catch (err) {
      next(err);
    }
  };

  /**
   * PUT /api/certificates/signers-config
   * Saves or updates the persistent institutional signers configuration and signature images in PostgreSQL.
   */
  public saveSignersConfig = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidSignersConfigDTO(req.body);
      const saved = await this.service.upsertSignersConfig(dto);
      res.status(200).json(createSuccessResponse(saved));
    } catch (err) {
      next(err);
    }
  };

  private extractFilter(req: Request): CertificateFilterDTO & { deduplicar?: boolean | undefined } {
    const filter: CertificateFilterDTO & { deduplicar?: boolean | undefined } = {};

    if (typeof req.query['donante_id'] === 'string' && req.query['donante_id'].trim()) {
      filter.donante_id = req.query['donante_id'].trim();
    }
    if (typeof req.query['donacion_id'] === 'string' && req.query['donacion_id'].trim()) {
      filter.donacion_id = req.query['donacion_id'].trim();
    }
    if (typeof req.query['tipo_certificado'] === 'string') {
      const upperType = req.query['tipo_certificado'].trim().toUpperCase();
      if (Object.values(TipoCertificado).includes(upperType as TipoCertificado)) {
        filter.tipo_certificado = upperType as TipoCertificado;
      }
    }
    if (typeof req.query['firmado_por_contador'] === 'string') {
      const rawFirmado = req.query['firmado_por_contador'].trim().toLowerCase();
      if (rawFirmado === 'true') filter.firmado_por_contador = true;
      if (rawFirmado === 'false') filter.firmado_por_contador = false;
    }
    if (req.query['deduplicar'] === 'true' || (req.query['deduplicar'] as unknown) === true) {
      filter.deduplicar = true;
    }

    return filter;
  }

  /**
   * Lists donation certificates with optional query filtering
   * (?donante_id=...&donacion_id=...&tipo_certificado=...&firmado_por_contador=...&deduplicar=true&page=...&limit=...).
   * Opt-in pagination: returns { data, meta: { pagination } } when page/limit are provided,
   * otherwise returns full collection array inside data.
   */
  public listCertificates = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const pagination = parsePagination(req.query);
      const result = await this.service.getAllCertificates(filter, pagination);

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
   * GET /api/certificates/stats
   * Aggregates certificates metrics by signed status and type.
   */
  public getStats = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filter = this.extractFilter(req);
      const stats = await this.service.getCertificatesStats(filter);
      res.status(200).json(createSuccessResponse(stats));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves a single certificate by UUID.
   */
  public getCertificateById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Certificate ID parameter is required');
      }

      const certificate = await this.service.getCertificateById(id.trim());
      res.status(200).json(createSuccessResponse(certificate));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Retrieves a single certificate by consecutive number.
   */
  public getCertificateByConsecutivo = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const numero = req.params['numero_consecutivo'];
      if (!numero || typeof numero !== 'string' || numero.trim().length === 0) {
        throw new BadRequestError('Certificate numero_consecutivo parameter is required');
      }

      const certificate = await this.service.getCertificateByConsecutivo(numero.trim());
      res.status(200).json(createSuccessResponse(certificate));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Creates a new donation certificate.
   */
  public createCertificate = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const dto = assertValidCreateCertificateDTO(req.body);
      const created = await this.service.createCertificate(dto);
      res.status(201).json(createSuccessResponse(created));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Updates an existing donation certificate.
   */
  public updateCertificate = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Certificate ID parameter is required');
      }

      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        throw new ValidationError('Request body must be a JSON object');
      }

      const details: ErrorDetail[] = [];
      const dto: UpdateCertificateDTO = {};

      if (body['tipo_certificado'] !== undefined) {
        const rawTipo =
          typeof body['tipo_certificado'] === 'string'
            ? body['tipo_certificado'].trim().toUpperCase()
            : '';
        if (!Object.values(TipoCertificado).includes(rawTipo as TipoCertificado)) {
          details.push({
            field: 'tipo_certificado',
            message: `tipo_certificado must be one of: ${Object.values(TipoCertificado).join(', ')}`,
          });
        } else {
          dto.tipo_certificado = rawTipo as TipoCertificado;
        }
      }

      if (body['url_archivo'] !== undefined) {
        if (body['url_archivo'] === null) {
          dto.url_archivo = null;
        } else if (typeof body['url_archivo'] === 'string' && body['url_archivo'].trim().length > 0) {
          dto.url_archivo = body['url_archivo'].trim();
        } else {
          details.push({
            field: 'url_archivo',
            message: 'url_archivo must be a non-empty string or null',
          });
        }
      }

      if (body['firmado_por_contador'] !== undefined) {
        if (typeof body['firmado_por_contador'] === 'boolean') {
          dto.firmado_por_contador = body['firmado_por_contador'];
        } else {
          details.push({
            field: 'firmado_por_contador',
            message: 'firmado_por_contador must be a boolean',
          });
        }
      }

      if (body['nombre_contador'] !== undefined) {
        if (body['nombre_contador'] === null) {
          dto.nombre_contador = null;
        } else if (
          typeof body['nombre_contador'] === 'string' &&
          body['nombre_contador'].trim().length > 0
        ) {
          dto.nombre_contador = body['nombre_contador'].trim();
        } else {
          details.push({
            field: 'nombre_contador',
            message: 'nombre_contador must be a non-empty string or null',
          });
        }
      }

      if (body['cedula_contador'] !== undefined) {
        dto.cedula_contador =
          body['cedula_contador'] === null
            ? null
            : String(body['cedula_contador']).trim() || null;
      }

      if (body['tarjeta_profesional_contador'] !== undefined) {
        if (body['tarjeta_profesional_contador'] === null) {
          dto.tarjeta_profesional_contador = null;
        } else if (
          typeof body['tarjeta_profesional_contador'] === 'string' &&
          body['tarjeta_profesional_contador'].trim().length > 0
        ) {
          dto.tarjeta_profesional_contador = body['tarjeta_profesional_contador'].trim();
        } else {
          details.push({
            field: 'tarjeta_profesional_contador',
            message: 'tarjeta_profesional_contador must be a non-empty string or null',
          });
        }
      }

      if (body['firma_contador_imagen'] !== undefined) {
        dto.firma_contador_imagen =
          body['firma_contador_imagen'] === null
            ? null
            : String(body['firma_contador_imagen']).trim() || null;
      }

      if (body['fecha_firma'] !== undefined) {
        if (body['fecha_firma'] === null) {
          dto.fecha_firma = null;
        } else if (!isNaN(Date.parse(String(body['fecha_firma'])))) {
          dto.fecha_firma = String(body['fecha_firma']);
        } else {
          details.push({
            field: 'fecha_firma',
            message: 'fecha_firma must be a valid date string or null',
          });
        }
      }

      if (details.length > 0) {
        throw new ValidationError('Certificate update validation failed', details);
      }

      const updated = await this.service.updateCertificate(id.trim(), dto);
      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Signs a certificate with accountant credentials.
   */
  public signCertificate = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Certificate ID parameter is required');
      }

      const dto = assertValidSignCertificateDTO(req.body);
      const signed = await this.service.signCertificate(id.trim(), dto);
      res.status(200).json(createSuccessResponse(signed));
    } catch (err) {
      next(err);
    }
  };

  /**
   * Deletes a donation certificate by ID.
   */
  public deleteCertificate = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params['id'];
      if (!id || typeof id !== 'string' || id.trim().length === 0) {
        throw new BadRequestError('Certificate ID parameter is required');
      }

      const deleted = await this.service.deleteCertificate(id.trim());
      res.status(200).json(createSuccessResponse(deleted));
    } catch (err) {
      next(err);
    }
  };

  // Aliases
  public list = this.listCertificates;
  public getById = this.getCertificateById;
  public getByConsecutivo = this.getCertificateByConsecutivo;
  public create = this.createCertificate;
  public update = this.updateCertificate;
  public sign = this.signCertificate;
  public delete = this.deleteCertificate;
}

export const certificateController = new CertificateController();
