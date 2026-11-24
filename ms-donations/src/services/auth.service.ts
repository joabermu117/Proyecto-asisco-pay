// src/services/auth.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  securityService,
  SecurityService,
} from './security.service.js';
import {
  EstadoTransaccion,
  EstadoSuscripcion,
  TipoPersona,
  type Donor,
  type Sponsorship,
  type Prisma,
} from '../generated/prisma/client.js';
import type {
  LookupDonorDto,
  LookupDonorResult,
  RegisterDonorDto,
  QuickRegisterDonorDto,
  LoginDto,
  ChangePasswordDto,
  AuthSuccessPayload,
  DonorProfilePayload,
  UpdateMySponsorshipDto,
} from '../dtos/auth.dto.js';
import {
  NotFoundError,
  BadRequestError,
  ForbiddenError,
} from '../utils/errors.js';
import {
  decodeSponsorshipTokenMetadata,
  encodeSponsorshipTokenMetadata,
  enrichSponsorshipRecord,
} from './sponsorship.service.js';

export class AuthService {
  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly secService: SecurityService = securityService
  ) {}

  /**
   * Searches donor by document or email.
   * Returns null if donor does not exist.
   */
  public async lookupDonor(dto: LookupDonorDto): Promise<LookupDonorResult | null> {
    let donor: Donor | null = null;

    if (dto.documento) {
      const docNum = dto.documento.trim().replace(/[\s.]/g, '');
      if (dto.tipo_documento) {
        donor = await this.db.donor.findUnique({
          where: {
            tipo_documento_numero_documento: {
              tipo_documento: dto.tipo_documento,
              numero_documento: docNum,
            },
          },
        });
      } else {
        donor = await this.db.donor.findFirst({
          where: { numero_documento: docNum },
        });
      }
    }

    if (!donor && dto.email) {
      const cleanEmail = dto.email.trim().toLowerCase();
      donor = await this.db.donor.findFirst({
        where: {
          correo: { equals: cleanEmail, mode: 'insensitive' },
        },
      });
    }

    if (!donor) {
      return null;
    }

    const donationCount = await this.db.donation.count({
      where: { donante_id: donor.id },
    });

    const activeSponsorshipCount = await this.db.sponsorship.count({
      where: {
        donante_id: donor.id,
        estado: EstadoSuscripcion.ACTIVA,
      },
    });

    return {
      id: donor.id,
      tipo_persona: donor.tipo_persona,
      tipo_documento: donor.tipo_documento,
      numero_documento: donor.numero_documento,
      nombre_razon_social: donor.nombre_razon_social,
      correo: donor.correo,
      celular: donor.celular,
      ciudad: donor.ciudad,
      hasSecurityAccount: Boolean(donor.usuario_id),
      isReturningDonor: donationCount > 0,
      previousDonationsCount: donationCount,
      hasActiveSponsorship: activeSponsorshipCount > 0,
    };
  }

  /**
   * Registers user in ms-security, upserts local donor, and cascades usuario_id.
   */
  public async registerDonor(dto: RegisterDonorDto): Promise<AuthSuccessPayload> {
    const docNum = dto.numero_documento.trim().replace(/[\s.]/g, '');
    const email = dto.email.trim().toLowerCase();
    const nombre = dto.nombre.trim();
    const phone = dto.celular ? dto.celular.trim().replace(/[\s()-]/g, '') : null;
    const city = dto.ciudad ? dto.ciudad.trim() : null;
    const tipoPersona = dto.tipo_persona ?? TipoPersona.NATURAL;

    // 1. Delegate registration to ms-security
    const secResponse = await this.secService.registerUser({
      nombre,
      email,
      password: dto.password,
      rol: 'DONANTE',
      documento: docNum,
      tipo_documento: dto.tipo_documento,
    });

    const userId = secResponse.usuario.id;

    // 2. Atomic cascade transaction in PostgreSQL
    const savedDonor = await this.db.$transaction(async (tx) => {
      let existing = await tx.donor.findUnique({
        where: {
          tipo_documento_numero_documento: {
            tipo_documento: dto.tipo_documento,
            numero_documento: docNum,
          },
        },
      });

      if (!existing) {
        existing = await tx.donor.findFirst({
          where: { correo: { equals: email, mode: 'insensitive' } },
        });
      }

      let d: Donor;
      if (existing) {
        d = await tx.donor.update({
          where: { id: existing.id },
          data: {
            usuario_id: userId,
            nombre_razon_social: nombre,
            correo: email,
            tipo_persona: tipoPersona,
            ...(phone !== null ? { celular: phone } : {}),
            ...(city !== null ? { ciudad: city } : {}),
          },
        });
      } else {
        d = await tx.donor.create({
          data: {
            usuario_id: userId,
            tipo_persona: tipoPersona,
            tipo_documento: dto.tipo_documento,
            numero_documento: docNum,
            nombre_razon_social: nombre,
            correo: email,
            celular: phone,
            ciudad: city,
          },
        });
      }

      // Cascade update usuario_id across all past donations and sponsorships
      await tx.donation.updateMany({
        where: { donante_id: d.id },
        data: { usuario_id: userId },
      });

      await tx.sponsorship.updateMany({
        where: { donante_id: d.id },
        data: { usuario_id: userId },
      });

      return d;
    });

    return {
      token: secResponse.token,
      user: {
        id: secResponse.usuario.id,
        nombre: secResponse.usuario.nombre,
        email: secResponse.usuario.email,
        rol: secResponse.usuario.rol,
        roles: secResponse.usuario.roles,
      },
      donor: savedDonor,
    };
  }

  /**
   * Quick donor registration ("Ingreso rápido"):
   * Creates the donor's account in ms-security using ONLY the data already collected
   * in the donation flow plus the password chosen directly by the donor.
   */
  public async quickRegisterDonor(
    dto: QuickRegisterDonorDto
  ): Promise<AuthSuccessPayload> {
    return this.registerDonor({
      ...dto,
      password: dto.password,
    });
  }

  /**
   * Authenticates against ms-security and auto-links local donor in cascade if needed.
   */
  public async login(dto: LoginDto): Promise<AuthSuccessPayload> {
    const secResponse = await this.secService.loginUser({
      email: dto.email.trim().toLowerCase(),
      password: dto.password,
    });

    const userId = secResponse.usuario.id;
    const email = secResponse.usuario.email.trim().toLowerCase();

    let donor = await this.db.donor.findFirst({
      where: {
        OR: [
          { usuario_id: userId },
          { correo: { equals: email, mode: 'insensitive' } },
        ],
      },
    });

    if (donor && donor.usuario_id !== userId) {
      donor = await this.db.$transaction(async (tx) => {
        const updated = await tx.donor.update({
          where: { id: donor!.id },
          data: { usuario_id: userId },
        });

        await tx.donation.updateMany({
          where: { donante_id: donor!.id },
          data: { usuario_id: userId },
        });

        await tx.sponsorship.updateMany({
          where: { donante_id: donor!.id },
          data: { usuario_id: userId },
        });

        return updated;
      });
    }

    return {
      token: secResponse.token,
      user: {
        id: secResponse.usuario.id,
        nombre: secResponse.usuario.nombre,
        email: secResponse.usuario.email,
        rol: secResponse.usuario.rol,
        roles: secResponse.usuario.roles,
      },
      donor,
    };
  }

  /**
   * Queries unified donor portal profile with history and enriched KPI metrics.
   */
  public async getDonorProfile(userId: string, token: string): Promise<DonorProfilePayload> {
    const secUser = await this.secService.getUserProfile(token);

    let donor = await this.db.donor.findFirst({
      where: {
        OR: [
          { usuario_id: userId },
          { correo: { equals: secUser.email, mode: 'insensitive' } },
        ],
      },
      include: {
        donations: {
          include: {
            iniciativa: true,
            certificates: { orderBy: { createdAt: 'desc' } },
            suscripcion: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        sponsorships: {
          orderBy: { createdAt: 'desc' },
        },
        certificates: {
          orderBy: { fecha_emision: 'desc' },
        },
      },
    });

    // Auto-link usuario_id if matched by email and currently unlinked
    if (donor && !donor.usuario_id) {
      await this.db.$transaction(async (tx) => {
        await tx.donor.update({
          where: { id: donor!.id },
          data: { usuario_id: userId },
        });
        await tx.donation.updateMany({
          where: { donante_id: donor!.id },
          data: { usuario_id: userId },
        });
        await tx.sponsorship.updateMany({
          where: { donante_id: donor!.id },
          data: { usuario_id: userId },
        });
      });
      donor.usuario_id = userId;
    }

    const donations = donor?.donations ?? [];
    const sponsorships = (donor?.sponsorships ?? []).map((s) =>
      enrichSponsorshipRecord(s)
    );
    const certificates = donor?.certificates ?? [];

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
      user: {
        id: secUser.id,
        nombre: secUser.nombre,
        email: secUser.email,
        rol: secUser.rol,
        roles: secUser.roles,
      },
      donor: donor
        ? {
            id: donor.id,
            usuario_id: donor.usuario_id,
            tipo_persona: donor.tipo_persona,
            tipo_documento: donor.tipo_documento,
            numero_documento: donor.numero_documento,
            nombre_razon_social: donor.nombre_razon_social,
            correo: donor.correo,
            celular: donor.celular,
            ciudad: donor.ciudad,
            createdAt: donor.createdAt,
            updatedAt: donor.updatedAt,
          }
        : null,
      metrics: {
        totalDonado,
        cantidadDonaciones: donations.length,
        donacionesAprobadas: approvedDonations.length,
        esPadrinoActivo,
        ultimaDonacionFecha,
      },
      donations,
      sponsorships,
      certificates,
    };
  }

  /**
   * Delegates password change to ms-security.
   */
  public async changePassword(
    token: string,
    dto: ChangePasswordDto
  ): Promise<{ success: boolean; message: string }> {
    return this.secService.changePassword(token, dto);
  }

  /**
   * Self-service sponsorship update with 403 Forbidden ownership enforcement.
   */
  public async updateMySponsorship(
    sponsorshipId: string,
    userId: string,
    dto: UpdateMySponsorshipDto
  ): Promise<Sponsorship> {
    const sponsorship = await this.db.sponsorship.findUnique({
      where: { id: sponsorshipId },
      include: { donante: true },
    });

    if (!sponsorship) {
      throw new NotFoundError(`Suscripción con ID '${sponsorshipId}' no encontrada`);
    }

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

    if (
      dto.frecuencia !== undefined ||
      dto.token_metodo_pago !== undefined ||
      dto.pago_automatico !== undefined
    ) {
      const currentMeta = decodeSponsorshipTokenMetadata(sponsorship.token_metodo_pago);
      data.token_metodo_pago = encodeSponsorshipTokenMetadata({
        frecuencia: dto.frecuencia ?? currentMeta.frecuencia,
        paymentToken:
          dto.token_metodo_pago !== undefined
            ? dto.token_metodo_pago
            : currentMeta.paymentSourceId,
        pagoAutomatico:
          dto.pago_automatico !== undefined
            ? dto.pago_automatico
            : currentMeta.pagoAutomatico,
        existingRawToken: sponsorship.token_metodo_pago,
      });
    }

    const updated = await this.db.sponsorship.update({
      where: { id: sponsorshipId },
      data,
      include: {
        donante: true,
        donations: {
          orderBy: { createdAt: 'desc' },
          take: 12,
        },
      },
    });

    return enrichSponsorshipRecord(updated);
  }
}

export const authService = new AuthService();
