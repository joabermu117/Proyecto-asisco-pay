// src/services/evidence.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import type {
  Evidence,
  EvidencePhoto,
  ImpactReport,
  Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateEvidenceDTO,
  UpdateEvidenceDTO,
  EvidenceFilterDTO,
  CreateEvidencePhotoInputDTO,
} from '../dtos/evidence.dto.js';
import { storageService, StorageService } from './storage.service.js';
import { NotFoundError, BadRequestError } from '../utils/errors.js';

export interface EvidenceWithRelations extends Evidence {
  reporte?: ImpactReport | undefined;
  photos?: EvidencePhoto[] | undefined;
}

export class EvidenceService {
  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly storage: StorageService = storageService
  ) {}

  /**
   * Resolves a photo input into a persisted URL:
   * - If file_base64 is provided, uploads the binary image to Supabase Storage and returns its public URL.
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
      'Photo requires either url_foto or file_base64 for Supabase Storage upload'
    );
  }

  /**
   * Lists all evidences with optional filtering by impact report ID.
   */
  public async getAllEvidences(filter?: EvidenceFilterDTO): Promise<EvidenceWithRelations[]> {
    const where: Prisma.EvidenceWhereInput = {};

    if (filter?.reporte_impacto_id) {
      where.reporte_impacto_id = filter.reporte_impacto_id;
    }

    return this.db.evidence.findMany({
      where,
      include: {
        reporte: true,
        photos: {
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { fecha_registro: 'desc' },
    });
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

    return evidence;
  }

  /**
   * Creates a new evidence record and optionally uploads/associates initial photos in Supabase Storage.
   */
  public async createEvidence(dto: CreateEvidenceDTO): Promise<EvidenceWithRelations> {
    const report = await this.db.impactReport.findUnique({
      where: { id: dto.reporte_impacto_id },
    });

    if (!report) {
      throw new NotFoundError(`Impact report with ID '${dto.reporte_impacto_id}' not found`);
    }

    // 1. Create the evidence record first so we have its UUID for Supabase Storage paths
    const createdEvidence = await this.db.evidence.create({
      data: {
        reporte_impacto_id: dto.reporte_impacto_id,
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
            caption: photoInput.caption ?? null,
          },
        });
      }
    }

    return this.getEvidenceById(createdEvidence.id);
  }

  /**
   * Updates an existing evidence record.
   */
  public async updateEvidence(
    id: string,
    dto: UpdateEvidenceDTO
  ): Promise<EvidenceWithRelations> {
    await this.getEvidenceById(id);

    const data: Prisma.EvidenceUpdateInput = {};

    if (dto.descripcion !== undefined) {
      data.descripcion = dto.descripcion.trim();
    }
    if (dto.fecha_registro !== undefined) {
      data.fecha_registro = new Date(dto.fecha_registro);
    }

    return this.db.evidence.update({
      where: { id },
      data,
      include: {
        reporte: true,
        photos: true,
      },
    });
  }

  /**
   * Deletes an evidence record by ID and removes its associated photos from Supabase Storage.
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
   * Uploads a photo to Supabase Storage (if file_base64 is given) or registers a url_foto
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
        caption: dto.caption ?? null,
      },
    });
  }

  /**
   * Deletes an evidence photo by photo ID and removes the file from Supabase Storage.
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
