// src/services/config.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import type { SystemConfig } from '../generated/prisma/client.js';

export interface UpdateSystemConfigDTO {
  whatsapp_number?: string | undefined;
  telefono_contacto?: string | null | undefined;
  correo_contacto?: string | null | undefined;
  direccion_contacto?: string | null | undefined;
}

export class ConfigService {
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Obtiene la configuración general del sistema (WhatsApp, teléfonos, correos).
   */
  public async getSystemConfig(): Promise<SystemConfig> {
    const config = await this.db.systemConfig.findUnique({
      where: { id: 'default' },
    });
    if (config) return config;

    return this.db.systemConfig.create({
      data: {
        id: 'default',
        whatsapp_number: '3104567890',
      },
    });
  }

  /**
   * Actualiza o crea la configuración general del sistema.
   */
  public async updateSystemConfig(dto: UpdateSystemConfigDTO): Promise<SystemConfig> {
    return this.db.systemConfig.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        whatsapp_number: dto.whatsapp_number ? dto.whatsapp_number.trim() : '3104567890',
        telefono_contacto: dto.telefono_contacto ?? null,
        correo_contacto: dto.correo_contacto ?? null,
        direccion_contacto: dto.direccion_contacto ?? null,
      },
      update: {
        ...(dto.whatsapp_number !== undefined
          ? { whatsapp_number: dto.whatsapp_number.trim() }
          : {}),
        ...(dto.telefono_contacto !== undefined
          ? { telefono_contacto: dto.telefono_contacto }
          : {}),
        ...(dto.correo_contacto !== undefined
          ? { correo_contacto: dto.correo_contacto }
          : {}),
        ...(dto.direccion_contacto !== undefined
          ? { direccion_contacto: dto.direccion_contacto }
          : {}),
      },
    });
  }
}

export const configService = new ConfigService();
