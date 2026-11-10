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
  InitiativeProgressSummary,
} from '../dtos/initiative.dto.js';
import {
  NotFoundError,
  BadRequestError,
} from '../utils/errors.js';
import type { ParsedPagination } from '../utils/pagination.js';

export interface InitiativeStats {
  total: number;
  iniciativas_activas: number;
  meta_total: number;
  total_recaudado: number;
  porcentaje_avance: number;
}

export class InitiativeService {
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Lists all initiatives with computed percentage of funds raised.
   * Supports opt-in pagination: returns { data, total } when pagination.isPaginated is true, otherwise returns full array.
   */
  public getAllInitiatives(
    filter?: { estado?: EstadoIniciativa },
    pagination?: undefined
  ): Promise<InitiativeSummary[]>;
  public getAllInitiatives(
    filter?: { estado?: EstadoIniciativa },
    pagination?: ParsedPagination
  ): Promise<{ data: InitiativeSummary[]; total: number } | InitiativeSummary[]>;
  public async getAllInitiatives(
    filter?: { estado?: EstadoIniciativa },
    pagination?: ParsedPagination
  ): Promise<{ data: InitiativeSummary[]; total: number } | InitiativeSummary[]> {
    const whereClause: Prisma.FundraisingInitiativeWhereInput = filter?.estado ? { estado: filter.estado } : {};

    if (pagination?.isPaginated) {
      const [initiatives, total] = await Promise.all([
        this.db.fundraisingInitiative.findMany({
          where: whereClause,
          include: {
            _count: {
              select: { donations: true, impactReports: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
        this.db.fundraisingInitiative.count({ where: whereClause }),
      ]);

      const data = initiatives.map((init) => {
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

      return { data, total };
    }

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
   * Aggregates fundraising campaign statistics across initiatives.
   */
  public async getInitiativesStats(): Promise<InitiativeStats> {
    const [activasAgg, totalCount] = await Promise.all([
      this.db.fundraisingInitiative.aggregate({
        where: { estado: EstadoIniciativa.ACTIVA },
        _sum: { meta_monto: true, monto_recaudado: true },
        _count: { id: true },
      }),
      this.db.fundraisingInitiative.count(),
    ]);

    const metaTotal = activasAgg._sum.meta_monto ? Number(activasAgg._sum.meta_monto) : 0;
    const totalRecaudado = activasAgg._sum.monto_recaudado
      ? Number(activasAgg._sum.monto_recaudado)
      : 0;
    const porcentaje = metaTotal > 0 ? (totalRecaudado / metaTotal) * 100 : 0;

    return {
      total: totalCount,
      iniciativas_activas: activasAgg._count.id || 0,
      meta_total: metaTotal,
      total_recaudado: totalRecaudado,
      porcentaje_avance: porcentaje,
    };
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
   * If created as ACTIVA, atomically deactivates any other active initiatives.
   */
  public async createInitiative(dto: CreateInitiativeDTO): Promise<FundraisingInitiative> {
    if (dto.meta_monto <= 0) {
      throw new BadRequestError('Goal amount (meta_monto) must be greater than 0');
    }

    const targetEstado = dto.estado ? (dto.estado as EstadoIniciativa) : EstadoIniciativa.ACTIVA;

    return this.db.$transaction(async (tx) => {
      if (targetEstado === EstadoIniciativa.ACTIVA) {
        // Desactivar cualquier otra iniciativa que esté actualmente activa
        await tx.fundraisingInitiative.updateMany({
          where: { estado: EstadoIniciativa.ACTIVA },
          data: { estado: EstadoIniciativa.FINALIZADA },
        });
      }

      return tx.fundraisingInitiative.create({
        data: {
          titulo: dto.titulo.trim(),
          objetivo: dto.objetivo.trim(),
          meta_monto: dto.meta_monto,
          monto_recaudado: 0,
          fecha_inicio: new Date(dto.fecha_inicio),
          fecha_fin: dto.fecha_fin ? new Date(dto.fecha_fin) : null,
          estado: targetEstado,
        },
      });
    });
  }

  /**
   * Updates an existing fundraising initiative campaign.
   * If updated to ACTIVA, atomically deactivates all other active initiatives.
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

    return this.db.$transaction(async (tx) => {
      if (data.estado === EstadoIniciativa.ACTIVA) {
        // Desactivar cualquier otra iniciativa que esté actualmente activa
        await tx.fundraisingInitiative.updateMany({
          where: {
            estado: EstadoIniciativa.ACTIVA,
            id: { not: id },
          },
          data: { estado: EstadoIniciativa.FINALIZADA },
        });
      }

      return tx.fundraisingInitiative.update({
        where: { id },
        data,
      });
    });
  }

  /**
   * Retrieves the currently active fundraising initiative (if any).
   */
  public async getActiveInitiative(): Promise<FundraisingInitiative | null> {
    return this.db.fundraisingInitiative.findFirst({
      where: { estado: EstadoIniciativa.ACTIVA },
      orderBy: { createdAt: 'desc' },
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

  /**
   * Resumen público de recaudación: agrega en PostgreSQL las iniciativas ACTIVAS
   * (meta total, total recaudado y porcentaje de avance global) junto a su detalle.
   */
  public async getActiveSummary(): Promise<InitiativeProgressSummary> {
    const [aggregate, initiatives] = await Promise.all([
      this.db.fundraisingInitiative.aggregate({
        where: { estado: EstadoIniciativa.ACTIVA },
        _sum: { meta_monto: true, monto_recaudado: true },
        _count: { id: true },
      }),
      this.getAllInitiatives({ estado: EstadoIniciativa.ACTIVA }),
    ]);

    const metaTotal = aggregate._sum.meta_monto ? Number(aggregate._sum.meta_monto) : 0;
    const totalRecaudado = aggregate._sum.monto_recaudado
      ? Number(aggregate._sum.monto_recaudado)
      : 0;
    const porcentaje = metaTotal > 0 ? Math.round((totalRecaudado / metaTotal) * 100) : 0;

    return {
      meta_total: metaTotal,
      total_recaudado: totalRecaudado,
      porcentaje_avance: porcentaje,
      porcentaje_clamped: Math.min(100, Math.max(0, porcentaje)),
      iniciativas_activas: aggregate._count.id || 0,
      iniciativas: initiatives,
    };
  }
}

export const initiativeService = new InitiativeService();
