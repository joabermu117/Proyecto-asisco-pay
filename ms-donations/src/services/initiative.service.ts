// src/services/initiative.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  EstadoIniciativa,
  type FundraisingInitiative,
  type Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateInitiativeDTO,
  UpdateInitiativeDTO,
  InitiativeSummary,
  InitiativeDetail,
} from '../dtos/initiative.dto.js';
import {
  NotFoundError,
  BadRequestError,
} from '../utils/errors.js';

export class InitiativeService {
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Lists all initiatives with computed percentage of funds raised.
   */
  public async getAllInitiatives(filter?: { estado?: EstadoIniciativa }): Promise<InitiativeSummary[]> {
    const whereClause = filter?.estado ? { estado: filter.estado } : {};
    const initiatives = await this.db.fundraisingInitiative.findMany({
      where: whereClause,
      include: {
        _count: {
          select: { donations: true, impactReports: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return initiatives.map((init) => {
      const meta = Number(init.meta_monto);
      const recaudado = Number(init.monto_recaudado);
      const porcentaje = meta > 0 ? Math.min(100, Math.round((recaudado / meta) * 100)) : 0;

      return {
        id: init.id,
        titulo: init.titulo,
        objetivo: init.objetivo,
        meta_monto: meta,
        monto_recaudado: recaudado,
        porcentaje_recaudado: porcentaje,
        fecha_inicio: init.fecha_inicio.toISOString(),
        fecha_fin: init.fecha_fin ? init.fecha_fin.toISOString() : null,
        estado: init.estado,
        donaciones_count: init._count.donations,
        reportes_count: init._count.impactReports,
      };
    });
  }

  /**
   * Retrieves single initiative with impact reports, evidences, and photos.
   */
  public async getInitiativeById(id: string): Promise<InitiativeDetail> {
    const initiative = await this.db.fundraisingInitiative.findUnique({
      where: { id },
      include: {
        impactReports: {
          include: {
            evidences: {
              include: {
                photos: true,
              },
            },
          },
          orderBy: { fecha_publicacion: 'desc' },
        },
      },
    });

    if (!initiative) {
      throw new NotFoundError(`Fundraising initiative with ID '${id}' not found`);
    }

    const meta = Number(initiative.meta_monto);
    const recaudado = Number(initiative.monto_recaudado);
    const porcentaje = meta > 0 ? Math.min(100, Math.round((recaudado / meta) * 100)) : 0;

    return {
      id: initiative.id,
      titulo: initiative.titulo,
      objetivo: initiative.objetivo,
      meta_monto: meta,
      monto_recaudado: recaudado,
      porcentaje_recaudado: porcentaje,
      fecha_inicio: initiative.fecha_inicio.toISOString(),
      fecha_fin: initiative.fecha_fin ? initiative.fecha_fin.toISOString() : null,
      estado: initiative.estado,
      impactReports: initiative.impactReports.map((report) => ({
        id: report.id,
        titulo: report.titulo,
        resumen: report.resumen,
        fecha_publicacion: report.fecha_publicacion.toISOString(),
        evidences: report.evidences.map((ev) => ({
          id: ev.id,
          descripcion: ev.descripcion,
          fecha_registro: ev.fecha_registro.toISOString(),
          photos: ev.photos.map((ph) => ({
            id: ph.id,
            url_foto: ph.url_foto,
            caption: ph.caption,
          })),
        })),
      })),
    };
  }

  /**
   * Creates a new fundraising campaign.
   */
  public async createInitiative(dto: CreateInitiativeDTO): Promise<FundraisingInitiative> {
    if (dto.meta_monto <= 0) {
      throw new BadRequestError('Goal amount (meta_monto) must be greater than 0');
    }

    return this.db.fundraisingInitiative.create({
      data: {
        titulo: dto.titulo.trim(),
        objetivo: dto.objetivo.trim(),
        meta_monto: dto.meta_monto,
        monto_recaudado: 0,
        fecha_inicio: new Date(dto.fecha_inicio),
        fecha_fin: dto.fecha_fin ? new Date(dto.fecha_fin) : null,
        estado: EstadoIniciativa.ACTIVA,
      },
    });
  }

  /**
   * Updates an existing fundraising initiative campaign.
   */
  public async updateInitiative(
    id: string,
    dto: UpdateInitiativeDTO
  ): Promise<FundraisingInitiative> {
    await this.getInitiativeById(id);

    const data: Prisma.FundraisingInitiativeUpdateInput = {};

    if (dto.titulo !== undefined) {
      data.titulo = dto.titulo.trim();
    }
    if (dto.objetivo !== undefined) {
      data.objetivo = dto.objetivo.trim();
    }
    if (dto.meta_monto !== undefined) {
      if (dto.meta_monto <= 0) {
        throw new BadRequestError('Goal amount (meta_monto) must be greater than 0');
      }
      data.meta_monto = dto.meta_monto;
    }
    if (dto.fecha_inicio !== undefined) {
      data.fecha_inicio = new Date(dto.fecha_inicio);
    }
    if (dto.fecha_fin !== undefined) {
      data.fecha_fin = dto.fecha_fin ? new Date(dto.fecha_fin) : null;
    }
    if (dto.estado !== undefined) {
      data.estado = dto.estado as EstadoIniciativa;
    }

    return this.db.fundraisingInitiative.update({
      where: { id },
      data,
    });
  }

  /**
   * Deletes a fundraising initiative by ID.
   */
  public async deleteInitiative(id: string): Promise<FundraisingInitiative> {
    await this.getInitiativeById(id);

    return this.db.fundraisingInitiative.delete({
      where: { id },
    });
  }

  /**
   * Atomically records a monetary contribution towards an initiative.
   */
  public async recordDonationContribution(initiativeId: string, amount: number): Promise<void> {
    if (amount <= 0) return;

    await this.db.fundraisingInitiative.update({
      where: { id: initiativeId },
      data: {
        monto_recaudado: {
          increment: amount,
        },
      },
    });
  }
}

export const initiativeService = new InitiativeService();
