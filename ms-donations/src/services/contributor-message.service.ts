// src/services/contributor-message.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  EstadoEnvio,
  type ContributorMessage,
  type Donor,
  type Donation,
  type Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateContributorMessageDTO,
  UpdateContributorMessageDTO,
  UpdateMessageStatusDTO,
  ContributorMessageFilterDTO,
} from '../dtos/contributor-message.dto.js';
import { NotFoundError } from '../utils/errors.js';
import type { ParsedPagination } from '../utils/pagination.js';

export interface ContributorMessageWithRelations extends ContributorMessage {
  donante?: Donor | undefined;
  donacion?: Donation | null | undefined;
}

export interface MessageStats {
  total: number;
  enviados: number;
  pendientes: number;
  fallidos: number;
  por_estado_envio: {
    ENVIADO: number;
    PENDIENTE: number;
    FALLIDO: number;
  };
  por_canal: {
    EMAIL: number;
    WHATSAPP: number;
    SMS: number;
  };
}

export class ContributorMessageService {
  constructor(private readonly db: PrismaClient = prisma) {}

  private buildWhereClause(filter?: ContributorMessageFilterDTO): Prisma.ContributorMessageWhereInput {
    const where: Prisma.ContributorMessageWhereInput = {};
    const andConditions: Prisma.ContributorMessageWhereInput[] = [];

    if (filter?.donante_id) {
      where.donante_id = filter.donante_id;
    }
    if (filter?.donacion_id) {
      where.donacion_id = filter.donacion_id;
    }
    if (filter?.tipo_canal) {
      where.tipo_canal = filter.tipo_canal;
    }
    if (filter?.estado_envio) {
      where.estado_envio = filter.estado_envio;
    }
    if (filter?.asunto_contains) {
      andConditions.push({
        asunto: { contains: filter.asunto_contains, mode: 'insensitive' },
      });
    }
    if (filter?.search) {
      const q = filter.search;
      andConditions.push({
        OR: [
          { asunto: { contains: q, mode: 'insensitive' } },
          { cuerpo: { contains: q, mode: 'insensitive' } },
          { donante: { nombre_razon_social: { contains: q, mode: 'insensitive' } } },
          { donante: { correo: { contains: q, mode: 'insensitive' } } },
          { donante: { numero_documento: { contains: q, mode: 'insensitive' } } },
        ],
      });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    return where;
  }

  /**
   * Lists contributor communication log messages with optional filters.
   * Supports opt-in pagination: returns { data, total } when pagination.isPaginated is true, otherwise returns full array.
   */
  public async getAllMessages(
    filter?: ContributorMessageFilterDTO,
    pagination?: ParsedPagination
  ): Promise<{ data: ContributorMessageWithRelations[]; total: number } | ContributorMessageWithRelations[]> {
    const where = this.buildWhereClause(filter);

    if (pagination?.isPaginated) {
      const [data, total] = await Promise.all([
        this.db.contributorMessage.findMany({
          where,
          include: {
            donante: true,
            donacion: true,
          },
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
        this.db.contributorMessage.count({ where }),
      ]);
      return { data, total };
    }

    return this.db.contributorMessage.findMany({
      where,
      include: {
        donante: true,
        donacion: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Aggregates contributor communication counts by delivery status and channel.
   */
  public async getMessagesStats(filter?: ContributorMessageFilterDTO): Promise<MessageStats> {
    const where = this.buildWhereClause(filter);

    const [total, estadoGroup, canalGroup] = await Promise.all([
      this.db.contributorMessage.count({ where }),
      this.db.contributorMessage.groupBy({
        by: ['estado_envio'],
        where,
        _count: { id: true },
      }),
      this.db.contributorMessage.groupBy({
        by: ['tipo_canal'],
        where,
        _count: { id: true },
      }),
    ]);

    let enviados = 0;
    let pendientes = 0;
    let fallidos = 0;

    for (const g of estadoGroup) {
      if (g.estado_envio === EstadoEnvio.ENVIADO) enviados = g._count.id;
      if (g.estado_envio === EstadoEnvio.PENDIENTE) pendientes = g._count.id;
      if (g.estado_envio === EstadoEnvio.FALLIDO) fallidos = g._count.id;
    }

    const por_canal = {
      EMAIL: 0,
      WHATSAPP: 0,
      SMS: 0,
    };
    for (const g of canalGroup) {
      if (g.tipo_canal in por_canal) {
        por_canal[g.tipo_canal as keyof typeof por_canal] = g._count.id;
      }
    }

    return {
      total,
      enviados,
      pendientes,
      fallidos,
      por_estado_envio: {
        ENVIADO: enviados,
        PENDIENTE: pendientes,
        FALLIDO: fallidos,
      },
      por_canal,
    };
  }

  /**
   * Retrieves a single contributor message by primary key UUID.
   */
  public async getMessageById(id: string): Promise<ContributorMessageWithRelations> {
    const message = await this.db.contributorMessage.findUnique({
      where: { id },
      include: {
        donante: true,
        donacion: true,
      },
    });

    if (!message) {
      throw new NotFoundError(`Contributor message with ID '${id}' not found`);
    }

    return message;
  }

  /**
   * Records a new contributor communication message in the database log.
   */
  public async createMessage(
    dto: CreateContributorMessageDTO
  ): Promise<ContributorMessageWithRelations> {
    if (dto.donacion_id) {
      const donation = await this.db.donation.findUnique({
        where: { id: dto.donacion_id },
      });
      if (!donation) {
        throw new NotFoundError(`Donation with ID '${dto.donacion_id}' not found`);
      }
    }

    const estadoEnvio = dto.estado_envio ?? EstadoEnvio.PENDIENTE;
    const fechaEnvio = dto.fecha_envio
      ? new Date(dto.fecha_envio)
      : estadoEnvio === EstadoEnvio.ENVIADO
        ? new Date()
        : null;

    return this.db.contributorMessage.create({
      data: {
        donante_id: dto.donante_id,
        donacion_id: dto.donacion_id ?? null,
        tipo_canal: dto.tipo_canal,
        asunto: dto.asunto.trim(),
        cuerpo: dto.cuerpo.trim(),
        estado_envio: estadoEnvio,
        fecha_envio: fechaEnvio,
      },
      include: {
        donante: true,
        donacion: true,
      },
    });
  }

  /**
   * Updates an existing contributor message.
   */
  public async updateMessage(
    id: string,
    dto: UpdateContributorMessageDTO
  ): Promise<ContributorMessageWithRelations> {
    await this.getMessageById(id);

    const data: Prisma.ContributorMessageUpdateInput = {};

    if (dto.tipo_canal !== undefined) {
      data.tipo_canal = dto.tipo_canal;
    }
    if (dto.asunto !== undefined) {
      data.asunto = dto.asunto.trim();
    }
    if (dto.cuerpo !== undefined) {
      data.cuerpo = dto.cuerpo.trim();
    }
    if (dto.estado_envio !== undefined) {
      data.estado_envio = dto.estado_envio;
      if (dto.estado_envio === EstadoEnvio.ENVIADO && dto.fecha_envio === undefined) {
        data.fecha_envio = new Date();
      }
    }
    if (dto.fecha_envio !== undefined) {
      data.fecha_envio = dto.fecha_envio ? new Date(dto.fecha_envio) : null;
    }

    return this.db.contributorMessage.update({
      where: { id },
      data,
      include: {
        donante: true,
        donacion: true,
      },
    });
  }

  /**
   * Updates the delivery status (PENDIENTE, ENVIADO, FALLIDO) and delivery date of a message.
   */
  public async updateMessageStatus(
    id: string,
    dto: UpdateMessageStatusDTO
  ): Promise<ContributorMessageWithRelations> {
    await this.getMessageById(id);

    const fechaEnvio =
      dto.fecha_envio !== undefined
        ? dto.fecha_envio
          ? new Date(dto.fecha_envio)
          : null
        : dto.estado_envio === EstadoEnvio.ENVIADO
          ? new Date()
          : undefined;

    return this.db.contributorMessage.update({
      where: { id },
      data: {
        estado_envio: dto.estado_envio,
        ...(fechaEnvio !== undefined ? { fecha_envio: fechaEnvio } : {}),
      },
      include: {
        donante: true,
        donacion: true,
      },
    });
  }

  /**
   * Deletes a contributor message by ID.
   */
  public async deleteMessage(id: string): Promise<ContributorMessage> {
    await this.getMessageById(id);

    return this.db.contributorMessage.delete({
      where: { id },
    });
  }
}

export const contributorMessageService = new ContributorMessageService();
