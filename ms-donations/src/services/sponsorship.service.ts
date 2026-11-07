// src/services/sponsorship.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  EstadoSuscripcion,
  type Sponsorship,
  type Donor,
  type Donation,
  type Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateSponsorshipDTO,
  SponsorshipResult,
  SponsorshipFrequency,
} from '../dtos/sponsorship.dto.js';
import { donationService, DonationService } from './donation.service.js';
import {
  NotFoundError,
  BadRequestError,
  ForbiddenError,
} from '../utils/errors.js';
import type { UpdateMySponsorshipDto } from '../dtos/auth.dto.js';

export interface SponsorshipWithRelations extends Sponsorship {
  donante?: Donor | undefined;
  donations?: Donation[] | undefined;
  frecuencia?: SponsorshipFrequency | undefined;
}

function inferSponsorshipFrequency(sub: SponsorshipWithRelations): SponsorshipFrequency {
  if (
    typeof sub.token_metodo_pago === 'string' &&
    sub.token_metodo_pago.toUpperCase().includes('ANUAL')
  ) {
    return 'ANUAL';
  }
  if (
    Array.isArray(sub.donations) &&
    sub.donations.some((d) => {
      const ref = (d.referencia || '').toUpperCase();
      return ref.startsWith('ASISCO-PADA-') || ref.startsWith('ASISCO-PADAC-');
    })
  ) {
    return 'ANUAL';
  }
  return 'MENSUAL';
}

export class SponsorshipService {
  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly donations: DonationService = donationService
  ) {}

  /**
   * Registers a new recurring Plan Padrino sponsorship (monthly or annual).
   * Upserts the donor record and persists the active sponsorship.
   */
  public async createSponsorship(dto: CreateSponsorshipDTO): Promise<SponsorshipResult> {
    if (dto.cuota_mensual <= 0) {
      throw new BadRequestError('Monthly quota (cuota_mensual) must be greater than 0');
    }

    if (dto.dia_cobro < 1 || dto.dia_cobro > 31) {
      throw new BadRequestError('Billing day (dia_cobro) must be between 1 and 31');
    }

    // 1. Upsert Donor Profile
    const donor = await this.donations.upsertDonor(dto.donor);

    const token =
      dto.token_metodo_pago ??
      (dto.frecuencia ? `FRECUENCIA:${dto.frecuencia}` : null);

    // 2. Persist Sponsorship
    const sponsorship = await this.db.sponsorship.create({
      data: {
        donante_id: donor.id,
        usuario_id: donor.usuario_id ?? null,
        cuota_mensual: dto.cuota_mensual,
        dia_cobro: dto.dia_cobro,
        estado: EstadoSuscripcion.ACTIVA,
        token_metodo_pago: token,
        fecha_inicio: new Date(),
      },
      include: {
        donante: true,
      },
    });

    const frecuencia: SponsorshipFrequency = dto.frecuencia ?? 'MENSUAL';

    return {
      sponsorship,
      donor,
      id: sponsorship.id,
      donante_id: donor.id,
      cuota_mensual: sponsorship.cuota_mensual,
      dia_cobro: sponsorship.dia_cobro,
      estado: sponsorship.estado,
      token_metodo_pago: sponsorship.token_metodo_pago,
      fecha_inicio: sponsorship.fecha_inicio,
      fecha_fin: sponsorship.fecha_fin,
      frecuencia,
    };
  }

  /**
   * Lists sponsorships with optional filtering by status and donor ID.
   */
  public async getAllSponsorships(filter?: {
    estado?: EstadoSuscripcion | undefined;
    donante_id?: string | undefined;
  }): Promise<SponsorshipWithRelations[]> {
    const where: Prisma.SponsorshipWhereInput = {};

    if (filter?.estado) {
      where.estado = filter.estado;
    }
    if (filter?.donante_id) {
      where.donante_id = filter.donante_id;
    }

    const list = await this.db.sponsorship.findMany({
      where,
      include: {
        donante: true,
        donations: {
          orderBy: { createdAt: 'desc' },
          take: 12,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return list.map((sub) => ({
      ...sub,
      frecuencia: inferSponsorshipFrequency(sub),
    }));
  }

  /**
   * Retrieves a sponsorship by primary key ID.
   */
  public async getSponsorshipById(id: string): Promise<SponsorshipWithRelations> {
    const sponsorship = await this.db.sponsorship.findUnique({
      where: { id },
      include: {
        donante: true,
        donations: {
          orderBy: { createdAt: 'desc' },
          take: 12,
        },
      },
    });

    if (!sponsorship) {
      throw new NotFoundError(`Sponsorship with ID '${id}' not found`);
    }

    return {
      ...sponsorship,
      frecuencia: inferSponsorshipFrequency(sponsorship),
    };
  }

  /**
   * Updates sponsorship status (ACTIVA, PAUSADA, CANCELADA).
   */
  public async updateStatus(id: string, status: EstadoSuscripcion): Promise<Sponsorship> {
    await this.getSponsorshipById(id);

    return this.db.sponsorship.update({
      where: { id },
      data: {
        estado: status,
        fecha_fin: status === EstadoSuscripcion.CANCELADA ? new Date() : null,
      },
      include: {
        donante: true,
      },
    });
  }

  /**
   * Cancels an active sponsorship and records cancellation date.
   */
  public async cancelSponsorship(id: string): Promise<Sponsorship> {
    return this.updateStatus(id, EstadoSuscripcion.CANCELADA);
  }

  /**
   * Updates sponsorship fields (cuota_mensual, dia_cobro, estado).
   */
  public async updateSponsorship(
    id: string,
    dto: {
      cuota_mensual?: number | undefined;
      dia_cobro?: number | undefined;
      estado?: EstadoSuscripcion | undefined;
    }
  ): Promise<SponsorshipWithRelations> {
    await this.getSponsorshipById(id);

    const data: Prisma.SponsorshipUpdateInput = {};
    if (dto.cuota_mensual !== undefined) {
      if (dto.cuota_mensual <= 0) {
        throw new BadRequestError('cuota_mensual must be greater than 0');
      }
      data.cuota_mensual = dto.cuota_mensual;
    }
    if (dto.dia_cobro !== undefined) {
      if (dto.dia_cobro < 1 || dto.dia_cobro > 31) {
        throw new BadRequestError('dia_cobro must be between 1 and 31');
      }
      data.dia_cobro = dto.dia_cobro;
    }
    if (dto.estado !== undefined) {
      data.estado = dto.estado;
      data.fecha_fin = dto.estado === EstadoSuscripcion.CANCELADA ? new Date() : null;
    }

    return this.db.sponsorship.update({
      where: { id },
      data,
      include: {
        donante: true,
        donations: {
          orderBy: { createdAt: 'desc' },
          take: 12,
        },
      },
    });
  }

  /**
   * Lists all active sponsorships for recurring billing execution.
   */
  public async listActiveSponsorships(): Promise<SponsorshipWithRelations[]> {
    return this.db.sponsorship.findMany({
      where: { estado: EstadoSuscripcion.ACTIVA },
      include: { donante: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Updates a sponsorship requested by the authenticated donor (Self-Service).
   * Enforces strict ownership verification (HTTP 403 Forbidden on mismatch).
   */
  public async updateSelfServiceSponsorship(
    id: string,
    userId: string,
    dto: UpdateMySponsorshipDto
  ): Promise<SponsorshipWithRelations> {
    const sponsorship = await this.db.sponsorship.findUnique({
      where: { id },
      include: {
        donante: true,
      },
    });

    if (!sponsorship) {
      throw new NotFoundError(`Suscripción con ID '${id}' no encontrada`);
    }

    // STRICT OWNERSHIP CHECK
    const isOwner =
      sponsorship.usuario_id === userId ||
      sponsorship.donante?.usuario_id === userId;

    if (!isOwner) {
      throw new ForbiddenError('No tiene autorización para modificar esta suscripción');
    }

    const data: Prisma.SponsorshipUpdateInput = {};

    // Auto-link usuario_id if currently null
    if (!sponsorship.usuario_id && userId) {
      data.usuario_id = userId;
    }

    const targetMonto = dto.monto ?? dto.cuota_mensual;
    if (targetMonto !== undefined) {
      if (typeof targetMonto !== 'number' || isNaN(targetMonto) || targetMonto <= 0) {
        throw new BadRequestError('cuota_mensual must be greater than 0');
      }
      data.cuota_mensual = targetMonto;
    }

    if (dto.dia_cobro !== undefined) {
      if (
        typeof dto.dia_cobro !== 'number' ||
        !Number.isInteger(dto.dia_cobro) ||
        dto.dia_cobro < 1 ||
        dto.dia_cobro > 31
      ) {
        throw new BadRequestError('dia_cobro must be between 1 and 31');
      }
      data.dia_cobro = dto.dia_cobro;
    }

    if (dto.estado !== undefined) {
      const estadoStr = String(dto.estado).trim().toUpperCase();
      if (!['ACTIVA', 'PAUSADA', 'CANCELADA'].includes(estadoStr)) {
        throw new BadRequestError('Estado de suscripción inválido');
      }
      data.estado = estadoStr as EstadoSuscripcion;
      data.fecha_fin = estadoStr === 'CANCELADA' ? new Date() : null;
    }

    return this.db.sponsorship.update({
      where: { id },
      data,
      include: {
        donante: true,
        donations: {
          orderBy: { createdAt: 'desc' },
          take: 12,
        },
      },
    });
  }
}

export const sponsorshipService = new SponsorshipService();
