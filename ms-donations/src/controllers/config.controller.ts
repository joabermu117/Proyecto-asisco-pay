// src/controllers/config.controller.ts
import type { Request, Response, NextFunction } from 'express';
import { configService, ConfigService } from '../services/config.service.js';
import { createSuccessResponse } from '../dtos/common.dto.js';

export class ConfigController {
  constructor(private readonly service: ConfigService = configService) {}

  /**
   * GET /api/config/system
   * Devuelve la configuración general (WhatsApp, contacto).
   */
  public getSystemConfig = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const config = await this.service.getSystemConfig();
      res.status(200).json(createSuccessResponse(config));
    } catch (err) {
      next(err);
    }
  };

  /**
   * PUT /api/config/system
   * Actualiza el número de WhatsApp y datos de contacto.
   */
  public updateSystemConfig = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;
      const whatsapp =
        typeof body['whatsapp_number'] === 'string'
          ? body['whatsapp_number']
          : typeof body['whatsapp'] === 'string'
          ? body['whatsapp']
          : undefined;

      const updated = await this.service.updateSystemConfig({
        whatsapp_number: whatsapp,
        telefono_contacto:
          typeof body['telefono_contacto'] === 'string'
            ? body['telefono_contacto']
            : undefined,
        correo_contacto:
          typeof body['correo_contacto'] === 'string'
            ? body['correo_contacto']
            : undefined,
        direccion_contacto:
          typeof body['direccion_contacto'] === 'string'
            ? body['direccion_contacto']
            : undefined,
      });

      res.status(200).json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };
}

export const configController = new ConfigController();
