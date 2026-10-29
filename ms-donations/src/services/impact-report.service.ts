// src/services/impact-report.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import type {
  ImpactReport,
  FundraisingInitiative,
  Evidence,
  EvidencePhoto,
  Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateImpactReportDTO,
  UpdateImpactReportDTO,
  ImpactReportFilterDTO,
} from '../dtos/impact-report.dto.js';
import { NotFoundError } from '../utils/errors.js';

export interface ImpactReportWithRelations extends ImpactReport {
  iniciativa?: FundraisingInitiative | undefined;
  evidences?: (Evidence & { photos?: EvidencePhoto[] | undefined })[] | undefined;
}

export class ImpactReportService {
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Lists all impact reports with optional filtering by initiative ID.
   */
  public async getAllImpactReports(
    filter?: ImpactReportFilterDTO
  ): Promise<ImpactReportWithRelations[]> {
    const where: Prisma.ImpactReportWhereInput = {};

    if (filter?.iniciativa_id) {
      where.iniciativa_id = filter.iniciativa_id;
    }

    return this.db.impactReport.findMany({
      where,
      include: {
        iniciativa: true,
        evidences: {
          include: {
            photos: true,
          },
          orderBy: { fecha_registro: 'desc' },
        },
      },
      orderBy: { fecha_publicacion: 'desc' },
    });
  }

  /**
   * Retrieves a single impact report by primary key UUID.
   */
  public async getImpactReportById(id: string): Promise<ImpactReportWithRelations> {
    const report = await this.db.impactReport.findUnique({
      where: { id },
      include: {
        iniciativa: true,
        evidences: {
          include: {
            photos: true,
          },
          orderBy: { fecha_registro: 'desc' },
        },
      },
    });

    if (!report) {
      throw new NotFoundError(`Impact report with ID '${id}' not found`);
    }

    return report;
  }

  /**
   * Creates a new impact report linked to a fundraising initiative.
   */
  public async createImpactReport(
    dto: CreateImpactReportDTO
  ): Promise<ImpactReportWithRelations> {
    const initiative = await this.db.fundraisingInitiative.findUnique({
      where: { id: dto.iniciativa_id },
    });

    if (!initiative) {
      throw new NotFoundError(`Fundraising initiative with ID '${dto.iniciativa_id}' not found`);
    }

    return this.db.impactReport.create({
      data: {
        iniciativa_id: dto.iniciativa_id,
        titulo: dto.titulo.trim(),
        resumen: dto.resumen.trim(),
        fecha_publicacion: dto.fecha_publicacion ? new Date(dto.fecha_publicacion) : new Date(),
      },
      include: {
        iniciativa: true,
        evidences: {
          include: {
            photos: true,
          },
        },
      },
    });
  }

  /**
   * Updates an existing impact report.
   */
  public async updateImpactReport(
    id: string,
    dto: UpdateImpactReportDTO
  ): Promise<ImpactReportWithRelations> {
    await this.getImpactReportById(id);

    const data: Prisma.ImpactReportUpdateInput = {};

    if (dto.titulo !== undefined) {
      data.titulo = dto.titulo.trim();
    }
    if (dto.resumen !== undefined) {
      data.resumen = dto.resumen.trim();
    }
    if (dto.fecha_publicacion !== undefined) {
      data.fecha_publicacion = new Date(dto.fecha_publicacion);
    }

    return this.db.impactReport.update({
      where: { id },
      data,
      include: {
        iniciativa: true,
        evidences: {
          include: {
            photos: true,
          },
        },
      },
    });
  }

  /**
   * Deletes an impact report by ID.
   */
  public async deleteImpactReport(id: string): Promise<ImpactReport> {
    await this.getImpactReportById(id);

    return this.db.impactReport.delete({
      where: { id },
    });
  }
}

export const impactReportService = new ImpactReportService();
