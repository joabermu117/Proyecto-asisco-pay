// src/services/donor.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  EstadoTransaccion,
  EstadoSuscripcion,
  type Donor,
  type Donation,
  type Sponsorship,
  type DonationCertificate,
  type ContributorMessage,
  type TipoPersona,
  type TipoDocumento,
  type Prisma,
} from '../generated/prisma/client.js';
import type { CreateDonorDTO } from '../dtos/donation.dto.js';
import { NotFoundError, ConflictError } from '../utils/errors.js';
import type { ParsedPagination } from '../utils/pagination.js';

export interface DonorWithHistory extends Donor {
  donations?: Donation[] | undefined;
  sponsorships?: Sponsorship[] | undefined;
  certificates?: DonationCertificate[] | undefined;
  messages?: ContributorMessage[] | undefined;
  total_donado: number;
  cantidad_donaciones: number;
  donaciones_aprobadas: number;
  es_padrino_activo: boolean;
  ultima_donacion_fecha: Date | null;
}

export interface DonorFilterDTO {
  search?: string | undefined;
  tipo_persona?: TipoPersona | undefined;
  tipo_documento?: TipoDocumento | undefined;
}

export interface DonorStats {
  total: number;
  por_tipo_persona: {
    NATURAL: number;
    JURIDICA: number;
  };
  padrinos_activos: number;
  total_recaudado: number;
  total_donado: number;
}

export interface UpdateDonorDTO {
  tipo_persona?: TipoPersona | undefined;
  tipo_documento?: TipoDocumento | undefined;
  numero_documento?: string | undefined;
  nombre_razon_social?: string | undefined;
  correo?: string | undefined;
  celular?: string | null | undefined;
  ciudad?: string | null | undefined;
}

export class DonorService {
  constructor(private readonly db: PrismaClient = prisma) {}

  private enrichDonor(
    donor: Donor & {
      donations?: Donation[];
      sponsorships?: Sponsorship[];
      certificates?: DonationCertificate[];
      messages?: ContributorMessage[];
    }
  ): DonorWithHistory {
    const donations = donor.donations ?? [];
    const sponsorships = donor.sponsorships ?? [];

    const approvedDonations = donations.filter(
      (d) =>
        d.estado_transaccion === EstadoTransaccion.APROBADA ||
        d.estado_transaccion === EstadoTransaccion.ENTREGADA
    );

    const totalDonado = approvedDonations.reduce(
      (acc, d) => acc + Number(d.monto ?? 0),
      0
    );

    const esPadrinoActivo = sponsorships.some(
      (s) => s.estado === EstadoSuscripcion.ACTIVA
    );

    const ultimaDonacionFecha =
      donations.length > 0 && donations[0] ? donations[0].createdAt : null;

    return {
      ...donor,
      total_donado: totalDonado,
      cantidad_donaciones: donations.length,
      donaciones_aprobadas: approvedDonations.length,
      es_padrino_activo: esPadrinoActivo,
      ultima_donacion_fecha: ultimaDonacionFecha,
    };
  }

  /**
   * Lists all donors with their historical donations, sponsorships, certificates, and summary metrics.
   * Supports opt-in pagination: returns { data, total } with lightweight projections when pagination.isPaginated is true,
   * avoiding eager loading of full historical collections (certificates/messages) for the directory page slice.
   */
  public async getAllDonors(
    filter?: DonorFilterDTO,
    pagination?: ParsedPagination
  ): Promise<{ data: DonorWithHistory[]; total: number } | DonorWithHistory[]> {
    const where: Prisma.DonorWhereInput = {};

    if (filter?.tipo_persona) {
      where.tipo_persona = filter.tipo_persona;
    }
    if (filter?.tipo_documento) {
      where.tipo_documento = filter.tipo_documento;
    }
    if (filter?.search && filter.search.trim().length > 0) {
      const q = filter.search.trim();
      where.OR = [
        { nombre_razon_social: { contains: q, mode: 'insensitive' } },
        { correo: { contains: q, mode: 'insensitive' } },
        { numero_documento: { contains: q, mode: 'insensitive' } },
        { ciudad: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (pagination?.isPaginated) {
      const [donors, total] = await Promise.all([
        this.db.donor.findMany({
          where,
          include: {
            donations: {
              select: {
                id: true,
                monto: true,
                estado_transaccion: true,
                createdAt: true,
              },
              orderBy: { createdAt: 'desc' },
            },
            sponsorships: {
              select: {
                id: true,
                estado: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
        this.db.donor.count({ where }),
      ]);

      const data = donors.map((donor) => this.enrichDonor(donor as any));
      return { data, total };
    }

    const donors = await this.db.donor.findMany({
      where,
      include: {
        donations: {
          orderBy: { createdAt: 'desc' },
        },
        sponsorships: {
          orderBy: { createdAt: 'desc' },
        },
        certificates: {
          orderBy: { fecha_emision: 'desc' },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return donors.map((donor) => this.enrichDonor(donor));
  }

  /**
   * Aggregates donor demographics and active sponsorship statistics.
   */
  public async getDonorsStats(filter?: DonorFilterDTO): Promise<DonorStats> {
    const where: Prisma.DonorWhereInput = {};

    if (filter?.tipo_persona) {
      where.tipo_persona = filter.tipo_persona;
    }
    if (filter?.tipo_documento) {
      where.tipo_documento = filter.tipo_documento;
    }
    if (filter?.search && filter.search.trim().length > 0) {
      const q = filter.search.trim();
      where.OR = [
        { nombre_razon_social: { contains: q, mode: 'insensitive' } },
        { correo: { contains: q, mode: 'insensitive' } },
        { numero_documento: { contains: q, mode: 'insensitive' } },
        { ciudad: { contains: q, mode: 'insensitive' } },
      ];
    }

    const hasDonorFilter = Object.keys(where).length > 0;

    const [total, grouped, activeSponsorshipsCount, approvedDonationsAgg] = await Promise.all([
      this.db.donor.count({ where }),
      this.db.donor.groupBy({
        by: ['tipo_persona'],
        where,
        _count: { id: true },
      }),
      this.db.sponsorship.count({
        where: {
          estado: EstadoSuscripcion.ACTIVA,
          ...(hasDonorFilter ? { donante: where } : {}),
        },
      }),
      this.db.donation.aggregate({
        where: {
          estado_transaccion: EstadoTransaccion.APROBADA,
          ...(hasDonorFilter ? { donante: where } : {}),
        },
        _sum: { monto: true },
      }),
    ]);

    const por_tipo_persona = {
      NATURAL: 0,
      JURIDICA: 0,
    };
    for (const g of grouped) {
      if (g.tipo_persona in por_tipo_persona) {
        por_tipo_persona[g.tipo_persona as keyof typeof por_tipo_persona] = g._count.id;
      }
    }

    const totalRecaudado = Number(approvedDonationsAgg._sum.monto ?? 0);

    return {
      total,
      por_tipo_persona,
      padrinos_activos: activeSponsorshipsCount,
      total_recaudado: totalRecaudado,
      total_donado: totalRecaudado,
    };
  }

  /**
   * Retrieves a single donor by ID with full historical audit trail.
   */
  public async getDonorById(id: string): Promise<DonorWithHistory> {
    const donor = await this.db.donor.findUnique({
      where: { id },
      include: {
        donations: {
          include: {
            iniciativa: true,
            certificates: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        sponsorships: {
          orderBy: { createdAt: 'desc' },
        },
        certificates: {
          orderBy: { fecha_emision: 'desc' },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!donor) {
      throw new NotFoundError(`Donor with ID '${id}' not found`);
    }

    return this.enrichDonor(donor);
  }

  /**
   * Creates or upserts a donor profile.
   */
  public async createDonor(dto: CreateDonorDTO): Promise<DonorWithHistory> {
    const docNum = dto.numero_documento.trim().replace(/[\s.]/g, '');
    const email = dto.correo.trim().toLowerCase();
    const name = dto.nombre_razon_social.trim();
    const phone = dto.celular ? dto.celular.trim().replace(/[\s()-]/g, '') : null;
    const city = dto.ciudad ? dto.ciudad.trim() : null;
    const userId = dto.usuario_id?.trim() || null;

    const upserted = await this.db.donor.upsert({
      where: {
        tipo_documento_numero_documento: {
          tipo_documento: dto.tipo_documento,
          numero_documento: docNum,
        },
      },
      update: {
        tipo_persona: dto.tipo_persona,
        nombre_razon_social: name,
        correo: email,
        celular: phone,
        ciudad: city,
        ...(userId ? { usuario_id: userId } : {}),
      },
      create: {
        tipo_persona: dto.tipo_persona,
        tipo_documento: dto.tipo_documento,
        numero_documento: docNum,
        nombre_razon_social: name,
        correo: email,
        celular: phone,
        ciudad: city,
        usuario_id: userId,
      },
      include: {
        donations: { orderBy: { createdAt: 'desc' } },
        sponsorships: { orderBy: { createdAt: 'desc' } },
        certificates: { orderBy: { fecha_emision: 'desc' } },
        messages: { orderBy: { createdAt: 'desc' } },
      },
    });

    return this.enrichDonor(upserted);
  }

  /**
   * Updates an existing donor profile by ID.
   */
  public async updateDonor(id: string, dto: UpdateDonorDTO): Promise<DonorWithHistory> {
    await this.getDonorById(id);

    const data: Prisma.DonorUpdateInput = {};

    if (dto.tipo_persona !== undefined) {
      data.tipo_persona = dto.tipo_persona;
    }
    if (dto.tipo_documento !== undefined) {
      data.tipo_documento = dto.tipo_documento;
    }
    if (dto.numero_documento !== undefined) {
      data.numero_documento = dto.numero_documento.trim().replace(/[\s.]/g, '');
    }
    if (dto.nombre_razon_social !== undefined) {
      data.nombre_razon_social = dto.nombre_razon_social.trim();
    }
    if (dto.correo !== undefined) {
      data.correo = dto.correo.trim().toLowerCase();
    }
    if (dto.celular !== undefined) {
      data.celular = dto.celular ? dto.celular.trim().replace(/[\s()-]/g, '') : null;
    }
    if (dto.ciudad !== undefined) {
      data.ciudad = dto.ciudad ? dto.ciudad.trim() : null;
    }

    const updated = await this.db.donor.update({
      where: { id },
      data,
      include: {
        donations: { orderBy: { createdAt: 'desc' } },
        sponsorships: { orderBy: { createdAt: 'desc' } },
        certificates: { orderBy: { fecha_emision: 'desc' } },
        messages: { orderBy: { createdAt: 'desc' } },
      },
    });

    return this.enrichDonor(updated);
  }

  /**
   * Deletes a donor profile by ID (if no donations/sponsorships exist, or cleans up messages).
   */
  public async deleteDonor(id: string): Promise<Donor> {
    const existing = await this.getDonorById(id);

    if ((existing.donations?.length ?? 0) > 0 || (existing.sponsorships?.length ?? 0) > 0) {
      throw new ConflictError(
        'Cannot delete a donor who already has registered donations or sponsorships in the audit history'
      );
    }

    await this.db.contributorMessage.deleteMany({
      where: { donante_id: id },
    });

    return this.db.donor.delete({
      where: { id },
    });
  }
}

export const donorService = new DonorService();
