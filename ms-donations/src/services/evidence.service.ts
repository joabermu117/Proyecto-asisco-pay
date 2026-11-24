// src/services/evidence.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  EstadoIniciativa,
  type Evidence,
  type EvidencePhoto,
  type ImpactReport,
  type Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateEvidenceDTO,
  UpdateEvidenceDTO,
  EvidenceFilterDTO,
  CreateEvidencePhotoInputDTO,
} from '../dtos/evidence.dto.js';
import { storageService, StorageService } from './storage.service.js';
import { NotFoundError, BadRequestError } from '../utils/errors.js';
import type { ParsedPagination } from '../utils/pagination.js';

const DEFAULT_EVIDENCE_BANK_INITIATIVE_ID = 'init_banco_evidencias_asisco';
const DEFAULT_EVIDENCE_BANK_REPORT_ID = 'rep_banco_evidencias_asisco';

export interface EvidenceWithRelations extends Evidence {
  reporte?: ImpactReport | undefined;
  photos?: EvidencePhoto[] | undefined;
  url_foto?: string | null | undefined;
}

export interface EvidenceStats {
  total: number;
  total_fotos: number;
}

export class EvidenceService {
  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly storage: StorageService = storageService
  ) {}

  /**
   * Formats an evidence record to include the primary `url_foto` convenience field
   * alongside the nested `photos` and `reporte` relations.
   */
  private enrichEvidence(
    record: Evidence & { reporte?: ImpactReport | null; photos?: EvidencePhoto[] }
  ): EvidenceWithRelations {
    const photos = record.photos ?? [];
    const primaryPhoto = photos[0];

    return {
      ...record,
      reporte: record.reporte ?? undefined,
      photos,
      url_foto: primaryPhoto?.url_foto ?? null,
    };
  }

  /**
   * Resolves or creates the default ImpactReport used by the general Evidence Bank
   * ("Banco de Evidencias ASISCO") when no explicit `reporte_impacto_id` is supplied.
   */
  private async ensureDefaultImpactReport(): Promise<ImpactReport> {
    const existingReport = await this.db.impactReport.findUnique({
      where: { id: DEFAULT_EVIDENCE_BANK_REPORT_ID },
    });
    if (existingReport) {
      return existingReport;
    }

    let initiative = await this.db.fundraisingInitiative.findUnique({
      where: { id: DEFAULT_EVIDENCE_BANK_INITIATIVE_ID },
    });

    if (!initiative) {
      initiative = await this.db.fundraisingInitiative.findFirst({
        orderBy: { createdAt: 'asc' },
      });
    }

    if (!initiative) {
      initiative = await this.db.fundraisingInitiative.create({
        data: {
          id: DEFAULT_EVIDENCE_BANK_INITIATIVE_ID,
          titulo: 'Programas Sociales y Banco de Evidencias ASISCO',
          objetivo:
            'Fondo general de programas sociales, talleres de formación y banco de evidencias para donantes de la Fundación ASISCO.',
          meta_monto: 60000000,
          monto_recaudado: 0,
          fecha_inicio: new Date(),
          estado: EstadoIniciativa.ACTIVA,
        },
      });
    }

    return this.db.impactReport.create({
      data: {
        id: DEFAULT_EVIDENCE_BANK_REPORT_ID,
        iniciativa_id: initiative.id,
        titulo: 'Banco General de Evidencias ASISCO',
        resumen:
          'Repositorio institucional de fotografías y evidencias de impacto para el envío de correos de agradecimiento a donantes y padrinos.',
        fecha_publicacion: new Date(),
      },
    });
  }

  /**
   * Resolves a photo input into a persisted URL or Data URI:
   * - If file_base64 is provided, uploads to Supabase Storage (if configured) or encodes as Data URI for PostgreSQL storage.
   * - Otherwise uses the provided url_foto.
   */
  private async resolvePhotoUrl(
    evidenceId: string,
    photoInput: CreateEvidencePhotoInputDTO
  ): Promise<string> {
    if (photoInput.file_base64 && photoInput.file_base64.trim().length > 0) {
      const uploaded = await this.storage.uploadEvidencePhoto({
        evidenceId,
        fileBase64: photoInput.file_base64,
        fileName: photoInput.file_name,
        contentType: photoInput.content_type,
      });
      return uploaded.url;
    }

    if (photoInput.url_foto && photoInput.url_foto.trim().length > 0) {
      return photoInput.url_foto.trim();
    }

    throw new BadRequestError(
      'Photo requires either url_foto or file_base64 for storage'
    );
  }

  /**
   * Lists all evidences with optional filtering by impact report ID or search query.
   * Supports opt-in pagination: returns { data, total } when pagination.isPaginated is true, otherwise returns full array.
   */
  public async getAllEvidences(
    filter?: EvidenceFilterDTO,
    pagination?: ParsedPagination
  ): Promise<{ data: EvidenceWithRelations[]; total: number } | EvidenceWithRelations[]> {
    const where: Prisma.EvidenceWhereInput = {};

    if (filter?.reporte_impacto_id) {
      where.reporte_impacto_id = filter.reporte_impacto_id;
    }

    if (filter?.search && filter.search.trim()) {
      const q = filter.search.trim();
      where.descripcion = { contains: q, mode: 'insensitive' };
    }

    if (pagination?.isPaginated) {
      const [rows, total] = await Promise.all([
        this.db.evidence.findMany({
          where,
          include: {
            reporte: true,
            photos: {
              orderBy: { createdAt: 'asc' },
            },
          },
          orderBy: { fecha_registro: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
        this.db.evidence.count({ where }),
      ]);
      return { data: rows.map((r) => this.enrichEvidence(r)), total };
    }

    const rows = await this.db.evidence.findMany({
      where,
      include: {
        reporte: true,
        photos: {
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { fecha_registro: 'desc' },
    });

    return rows.map((r) => this.enrichEvidence(r));
  }

  /**
   * Aggregates evidence records count and associated photos count.
   */
  public async getEvidencesStats(filter?: EvidenceFilterDTO): Promise<EvidenceStats> {
    const where: Prisma.EvidenceWhereInput = {};

    if (filter?.reporte_impacto_id) {
      where.reporte_impacto_id = filter.reporte_impacto_id;
    }

    if (filter?.search && filter.search.trim()) {
      const q = filter.search.trim();
      where.descripcion = { contains: q, mode: 'insensitive' };
    }

    const [total, totalFotos] = await Promise.all([
      this.db.evidence.count({ where }),
      this.db.evidencePhoto.count(
        Object.keys(where).length > 0
          ? {
              where: {
                evidencia: where,
              },
            }
          : undefined
      ),
    ]);

    return {
      total,
      total_fotos: totalFotos,
    };
  }

  /**
   * Retrieves a single evidence record by primary key UUID.
   */
  public async getEvidenceById(id: string): Promise<EvidenceWithRelations> {
    const evidence = await this.db.evidence.findUnique({
      where: { id },
      include: {
        reporte: true,
        photos: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!evidence) {
      throw new NotFoundError(`Evidence with ID '${id}' not found`);
    }

    return this.enrichEvidence(evidence);
  }

  /**
   * Creates a new evidence record (automatically resolving the default Evidence Bank report if omitted)
   * and persists its associated photos in the database.
   */
  public async createEvidence(dto: CreateEvidenceDTO): Promise<EvidenceWithRelations> {
    let reportId = dto.reporte_impacto_id?.trim();

    if (
      !reportId ||
      reportId === 'default' ||
      reportId === 'banco-evidencias' ||
      reportId === DEFAULT_EVIDENCE_BANK_REPORT_ID
    ) {
      const defaultReport = await this.ensureDefaultImpactReport();
      reportId = defaultReport.id;
    } else {
      const report = await this.db.impactReport.findUnique({
        where: { id: reportId },
      });

      if (!report) {
        throw new NotFoundError(`Impact report with ID '${reportId}' not found`);
      }
    }

    // 1. Create the evidence record in PostgreSQL
    const createdEvidence = await this.db.evidence.create({
      data: {
        reporte_impacto_id: reportId,
        descripcion: dto.descripcion.trim(),
        fecha_registro: dto.fecha_registro ? new Date(dto.fecha_registro) : new Date(),
      },
    });

    // 2. If initial photos are included, upload/resolve each one and persist EvidencePhoto rows
    if (dto.photos && dto.photos.length > 0) {
      for (const photoInput of dto.photos) {
        const resolvedUrl = await this.resolvePhotoUrl(createdEvidence.id, photoInput);
        await this.db.evidencePhoto.create({
          data: {
            evidencia_id: createdEvidence.id,
            url_foto: resolvedUrl,
            caption: photoInput.caption?.trim() || null,
          },
        });
      }
    }

    return this.getEvidenceById(createdEvidence.id);
  }

  /**
   * Updates an existing evidence record and optionally replaces/adds photos.
   */
  public async updateEvidence(
    id: string,
    dto: UpdateEvidenceDTO
  ): Promise<EvidenceWithRelations> {
    const existing = await this.getEvidenceById(id);

    const data: Prisma.EvidenceUpdateInput = {};

    if (dto.descripcion !== undefined) {
      data.descripcion = dto.descripcion.trim();
    }
    if (dto.fecha_registro !== undefined) {
      data.fecha_registro = new Date(dto.fecha_registro);
    }

    if (Object.keys(data).length > 0) {
      await this.db.evidence.update({
        where: { id },
        data,
      });
    }

    // If new photos were sent in update, replace existing photos
    if (dto.photos && dto.photos.length > 0) {
      if (existing.photos && existing.photos.length > 0) {
        await Promise.all(
          existing.photos.map((photo) => this.storage.removePhotoByPublicUrl(photo.url_foto))
        );
        await this.db.evidencePhoto.deleteMany({
          where: { evidencia_id: id },
        });
      }

      for (const photoInput of dto.photos) {
        const resolvedUrl = await this.resolvePhotoUrl(id, photoInput);
        await this.db.evidencePhoto.create({
          data: {
            evidencia_id: id,
            url_foto: resolvedUrl,
            caption: photoInput.caption?.trim() || null,
          },
        });
      }
    }

    return this.getEvidenceById(id);
  }

  /**
   * Deletes an evidence record by ID and removes its associated photos.
   */
  public async deleteEvidence(id: string): Promise<Evidence> {
    const existing = await this.getEvidenceById(id);

    if (existing.photos && existing.photos.length > 0) {
      await Promise.all(
        existing.photos.map((photo) => this.storage.removePhotoByPublicUrl(photo.url_foto))
      );
    }

    return this.db.evidence.delete({
      where: { id },
    });
  }

  /**
   * Lists all photos associated with an evidence record.
   */
  public async getPhotosByEvidenceId(evidenceId: string): Promise<EvidencePhoto[]> {
    await this.getEvidenceById(evidenceId);

    return this.db.evidencePhoto.findMany({
      where: { evidencia_id: evidenceId },
      orderBy: { createdAt: 'asc' },
    });
  }

  /**
   * Uploads a photo (if file_base64 is given) or registers a url_foto
   * and links it to the specified evidence record.
   */
  public async addPhotoToEvidence(
    evidenceId: string,
    dto: CreateEvidencePhotoInputDTO
  ): Promise<EvidencePhoto> {
    await this.getEvidenceById(evidenceId);

    const resolvedUrl = await this.resolvePhotoUrl(evidenceId, dto);

    return this.db.evidencePhoto.create({
      data: {
        evidencia_id: evidenceId,
        url_foto: resolvedUrl,
        caption: dto.caption?.trim() || null,
      },
    });
  }

  /**
   * Deletes an evidence photo by photo ID.
   */
  public async deleteEvidencePhoto(photoId: string): Promise<EvidencePhoto> {
    const photo = await this.db.evidencePhoto.findUnique({
      where: { id: photoId },
    });

    if (!photo) {
      throw new NotFoundError(`Evidence photo with ID '${photoId}' not found`);
    }

    await this.storage.removePhotoByPublicUrl(photo.url_foto);

    return this.db.evidencePhoto.delete({
      where: { id: photoId },
    });
  }
}

export const evidenceService = new EvidenceService();
