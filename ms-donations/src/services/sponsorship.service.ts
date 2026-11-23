// src/services/sponsorship.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  EstadoSuscripcion,
  EstadoTransaccion,
  EstadoIniciativa,
  TipoDonacion,
  CanalComunicacion,
  EstadoEnvio,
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
import type { WompiWebhookEvent } from '../dtos/webhook.dto.js';
import {
  wompiService,
  type IWompiService,
  type WompiCardTokenInput,
} from './wompi.service.js';
import { donationService, DonationService } from './donation.service.js';
import { notificationClient } from './notification-client.service.js';
import {
  NotFoundError,
  BadRequestError,
  ForbiddenError,
} from '../utils/errors.js';
import { getAdminRoles, hasAnyRole } from '../config/roles.js';
import type { SecurityUser } from './security.service.js';
import type { UpdateMySponsorshipDto } from '../dtos/auth.dto.js';
import type { ParsedPagination } from '../utils/pagination.js';

export interface SponsorshipFilter {
  estado?: EstadoSuscripcion | undefined;
  donante_id?: string | undefined;
}

export interface SponsorshipStats {
  total: number;
  activas: number;
  pausadas: number;
  canceladas: number;
  por_estado: {
    ACTIVA: number;
    PAUSADA: number;
    CANCELADA: number;
  };
  recaudo_mensual_estimado: number;
}

export interface SponsorshipWithRelations extends Sponsorship {
  donante?: Donor | undefined;
  donations?: Donation[] | undefined;
  frecuencia?: SponsorshipFrequency | undefined;
  pago_automatico?: boolean | undefined;
  payment_source_id?: string | null | undefined;
  tiene_metodo_tokenizado?: boolean | undefined;
}

export interface TokenizeSponsorshipInput {
  type?: 'CARD' | 'NEQUI' | undefined;
  token?: string | undefined;
  payment_source_id?: string | number | undefined;
  card?: WompiCardTokenInput | undefined;
  phone_number?: string | undefined;
  frecuencia?: SponsorshipFrequency | undefined;
  acceptance_token?: string | undefined;
  accept_personal_data?: string | undefined;
}

export interface SponsorshipChargeResult {
  sponsorshipId: string;
  frecuencia: SponsorshipFrequency;
  reference: string;
  amountCOP: number;
  wompiTransactionId: string;
  wompiStatus: string;
  donation: Donation;
}

export interface BatchBillingExecutionSummary {
  referenceDate: string;
  evaluatedCount: number;
  dueCount: number;
  chargedCount: number;
  notifiedCount?: number;
  failedCount: number;
  results: Array<{
    sponsorshipId: string;
    frecuencia: SponsorshipFrequency;
    status: 'CHARGED' | 'SKIPPED' | 'FAILED' | 'NOTIFIED';
    reference?: string | undefined;
    wompiTransactionId?: string | undefined;
    reason?: string | undefined;
  }>;
}

/**
 * Decodes billing frequency ('MENSUAL' | 'ANUAL'), payment mode (`pagoAutomatico`: false by default / reminder-only),
 * and the Wompi `payment_source_id` / token stored in `sponsorship.token_metodo_pago`,
 * with fallback to linked donation references.
 */
export function decodeSponsorshipTokenMetadata(
  rawToken: string | null | undefined,
  donations?: Donation[] | null | undefined
): {
  frecuencia: SponsorshipFrequency;
  paymentSourceId: string | null;
  tieneMetodoTokenizado: boolean;
  pagoAutomatico: boolean;
} {
  let frecuencia: SponsorshipFrequency | null = null;
  let paymentSourceId: string | null = null;
  let pagoAutomatico = false;

  if (typeof rawToken === 'string' && rawToken.trim().length > 0) {
    const trimmed = rawToken.trim();
    const parts = trimmed.split('|').map((p) => p.trim());

    for (const part of parts) {
      const upper = part.toUpperCase();
      if (upper === 'FRECUENCIA:ANUAL' || upper === 'FREQ:ANUAL') {
        frecuencia = 'ANUAL';
      } else if (upper === 'FRECUENCIA:MENSUAL' || upper === 'FREQ:MENSUAL') {
        frecuencia = 'MENSUAL';
      } else if (upper === 'MODE:AUTO' || upper === 'AUTO:TRUE' || upper === 'AUTOPAY:TRUE') {
        pagoAutomatico = true;
      } else if (upper === 'MODE:REMINDER' || upper === 'AUTO:FALSE' || upper === 'AUTOPAY:FALSE') {
        pagoAutomatico = false;
      } else if (upper.startsWith('PS:') || upper.startsWith('TOKEN:')) {
        const val = part.slice(part.indexOf(':') + 1).trim();
        if (val && !/^(FRECUENCIA|FREQ|MODE):/i.test(val)) {
          paymentSourceId = val;
        }
      } else if (parts.length === 1 && !upper.includes(':')) {
        // Legacy / raw payment token or numeric payment_source_id stored directly
        paymentSourceId = part;
      }
    }
  }

  if (!frecuencia && Array.isArray(donations)) {
    const hasAnnualRef = donations.some((d) => {
      const ref = (d.referencia || '').toUpperCase();
      return (
        ref.startsWith('ASISCO-PADA-') ||
        ref.startsWith('ASISCO-PADAC-') ||
        ref.startsWith('ASISCO-PADAAU-') ||
        ref.startsWith('ASISCO-PADAAUC-')
      );
    });
    if (hasAnnualRef) {
      frecuencia = 'ANUAL';
    }
  }

  return {
    frecuencia: frecuencia ?? 'MENSUAL',
    paymentSourceId,
    tieneMetodoTokenizado: Boolean(paymentSourceId),
    pagoAutomatico,
  };
}

/**
 * Encodes `frecuencia` ('MENSUAL' | 'ANUAL'), `paymentToken` (`payment_source_id` or card/Nequi token),
 * and `pagoAutomatico` (`MODE:AUTO` | `MODE:REMINDER`) into `sponsorship.token_metodo_pago` without losing values.
 */
export function encodeSponsorshipTokenMetadata(params: {
  frecuencia?: SponsorshipFrequency | null | undefined;
  paymentToken?: string | null | undefined;
  pagoAutomatico?: boolean | undefined;
  existingRawToken?: string | null | undefined;
}): string | null {
  const existing = decodeSponsorshipTokenMetadata(params.existingRawToken);
  const hasExistingFreqTag =
    typeof params.existingRawToken === 'string' &&
    /FRECUENCIA:|FREQ:/i.test(params.existingRawToken);
  const hasExistingModeTag =
    typeof params.existingRawToken === 'string' &&
    /MODE:|AUTO:|AUTOPAY:/i.test(params.existingRawToken);

  // If paymentToken itself is an already-encoded metadata string (e.g. FRECUENCIA:MENSUAL|MODE:REMINDER), parse it cleanly
  let incomingTokenMeta: ReturnType<typeof decodeSponsorshipTokenMetadata> | null = null;
  let incomingHasMode = false;
  let incomingHasFreq = false;
  if (
    typeof params.paymentToken === 'string' &&
    /(FRECUENCIA:|FREQ:|MODE:|PS:|TOKEN:)/i.test(params.paymentToken)
  ) {
    incomingTokenMeta = decodeSponsorshipTokenMetadata(params.paymentToken);
    incomingHasMode = /MODE:|AUTO:|AUTOPAY:/i.test(params.paymentToken);
    incomingHasFreq = /FRECUENCIA:|FREQ:/i.test(params.paymentToken);
  }

  const nextFreq: SponsorshipFrequency | null =
    params.frecuencia ??
    (incomingHasFreq && incomingTokenMeta ? incomingTokenMeta.frecuencia : null) ??
    (hasExistingFreqTag ? existing.frecuencia : null);

  const nextToken: string | null =
    params.paymentToken !== undefined
      ? incomingTokenMeta
        ? incomingTokenMeta.paymentSourceId
        : params.paymentToken?.trim() || null
      : existing.paymentSourceId;

  const nextAutoPay: boolean | null =
    params.pagoAutomatico !== undefined
      ? params.pagoAutomatico
      : incomingHasMode && incomingTokenMeta
        ? incomingTokenMeta.pagoAutomatico
        : hasExistingModeTag
          ? existing.pagoAutomatico
          : null;

  const segments: string[] = [];
  if (nextFreq) {
    segments.push(`FRECUENCIA:${nextFreq}`);
  }
  if (nextToken) {
    segments.push(`PS:${nextToken}`);
  }
  if (nextAutoPay !== null) {
    segments.push(nextAutoPay ? 'MODE:AUTO' : 'MODE:REMINDER');
  }

  if (segments.length === 0) {
    return null;
  }
  return segments.join('|');
}

/**
 * Enriches a Sponsorship record with decoded `frecuencia`, `pago_automatico`, `payment_source_id`, and `tiene_metodo_tokenizado`.
 */
export function enrichSponsorshipRecord(
  sub: Sponsorship & { donante?: Donor | undefined; donations?: Donation[] | undefined }
): SponsorshipWithRelations {
  const meta = decodeSponsorshipTokenMetadata(sub.token_metodo_pago, sub.donations);
  return {
    ...sub,
    frecuencia: meta.frecuencia,
    pago_automatico: meta.pagoAutomatico,
    payment_source_id: meta.paymentSourceId,
    tiene_metodo_tokenizado: meta.tieneMetodoTokenizado,
  };
}

export class SponsorshipService {
  private _donations: DonationService | undefined;

  constructor(
    private readonly db: PrismaClient = prisma,
    donations?: DonationService | undefined,
    private readonly wompi: IWompiService = wompiService
  ) {
    this._donations = donations;
  }

  private get donations(): DonationService {
    return this._donations ?? donationService;
  }

  /**
   * Registers a new recurring Plan Padrino sponsorship (monthly or annual).
   * Upserts the donor record and persists the active sponsorship preserving both frequency and payment token.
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

    const encodedToken = encodeSponsorshipTokenMetadata({
      frecuencia: dto.frecuencia,
      paymentToken: dto.token_metodo_pago ?? null,
      pagoAutomatico: dto.pago_automatico ?? false,
    });

    // 2. Persist Sponsorship
    const sponsorship = await this.db.sponsorship.create({
      data: {
        donante_id: donor.id,
        usuario_id: donor.usuario_id ?? null,
        cuota_mensual: dto.cuota_mensual,
        dia_cobro: dto.dia_cobro,
        estado: EstadoSuscripcion.ACTIVA,
        token_metodo_pago: encodedToken,
        fecha_inicio: new Date(),
      },
      include: {
        donante: true,
      },
    });

    const meta = decodeSponsorshipTokenMetadata(sponsorship.token_metodo_pago);
    const frecuencia: SponsorshipFrequency = dto.frecuencia ?? meta.frecuencia;

    return {
      sponsorship: {
        ...sponsorship,
        frecuencia,
        pago_automatico: meta.pagoAutomatico,
      },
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
   * Supports opt-in pagination: returns { data, total } when pagination.isPaginated is true, otherwise returns full array.
   */
  public async getAllSponsorships(
    filter?: SponsorshipFilter,
    pagination?: ParsedPagination
  ): Promise<{ data: SponsorshipWithRelations[]; total: number } | SponsorshipWithRelations[]> {
    const where: Prisma.SponsorshipWhereInput = {};

    if (filter?.estado) {
      where.estado = filter.estado;
    }
    if (filter?.donante_id) {
      where.donante_id = filter.donante_id;
    }

    if (pagination?.isPaginated) {
      const [list, total] = await Promise.all([
        this.db.sponsorship.findMany({
          where,
          include: {
            donante: true,
            donations: {
              orderBy: { createdAt: 'desc' },
              take: 12,
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
        this.db.sponsorship.count({ where }),
      ]);

      return { data: list.map((sub) => enrichSponsorshipRecord(sub)), total };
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

    return list.map((sub) => enrichSponsorshipRecord(sub));
  }

  /**
   * Aggregates active sponsorship counts and monthly recurring sums.
   */
  public async getSponsorshipsStats(filter?: SponsorshipFilter): Promise<SponsorshipStats> {
    const where: Prisma.SponsorshipWhereInput = {};

    if (filter?.estado) {
      where.estado = filter.estado;
    }
    if (filter?.donante_id) {
      where.donante_id = filter.donante_id;
    }

    const [total, grouped, activeSum] = await Promise.all([
      this.db.sponsorship.count({ where }),
      this.db.sponsorship.groupBy({
        by: ['estado'],
        where,
        _count: { id: true },
      }),
      this.db.sponsorship.aggregate({
        where: {
          ...where,
          estado: EstadoSuscripcion.ACTIVA,
        },
        _sum: { cuota_mensual: true },
      }),
    ]);

    let activas = 0;
    let pausadas = 0;
    let canceladas = 0;

    for (const g of grouped) {
      if (g.estado === EstadoSuscripcion.ACTIVA) activas = g._count.id;
      if (g.estado === EstadoSuscripcion.PAUSADA) pausadas = g._count.id;
      if (g.estado === EstadoSuscripcion.CANCELADA) canceladas = g._count.id;
    }

    return {
      total,
      activas,
      pausadas,
      canceladas,
      por_estado: {
        ACTIVA: activas,
        PAUSADA: pausadas,
        CANCELADA: canceladas,
      },
      recaudo_mensual_estimado: Number(activeSum._sum.cuota_mensual ?? 0),
    };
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

    return enrichSponsorshipRecord(sponsorship);
  }

  /**
   * Updates sponsorship status (ACTIVA, PAUSADA, CANCELADA).
   */
  public async updateStatus(id: string, status: EstadoSuscripcion): Promise<SponsorshipWithRelations> {
    await this.getSponsorshipById(id);

    const updated = await this.db.sponsorship.update({
      where: { id },
      data: {
        estado: status,
        fecha_fin: status === EstadoSuscripcion.CANCELADA ? new Date() : null,
      },
      include: {
        donante: true,
      },
    });

    return enrichSponsorshipRecord(updated);
  }

  /**
   * Cancels an active sponsorship and records cancellation date.
   */
  public async cancelSponsorship(id: string): Promise<SponsorshipWithRelations> {
    return this.updateStatus(id, EstadoSuscripcion.CANCELADA);
  }

  /**
   * Updates sponsorship fields (cuota_mensual, dia_cobro, estado, frecuencia, token_metodo_pago).
   */
  public async updateSponsorship(
    id: string,
    dto: {
      cuota_mensual?: number | undefined;
      dia_cobro?: number | undefined;
      estado?: EstadoSuscripcion | undefined;
      frecuencia?: SponsorshipFrequency | undefined;
      pago_automatico?: boolean | undefined;
      token_metodo_pago?: string | null | undefined;
    }
  ): Promise<SponsorshipWithRelations> {
    const existing = await this.getSponsorshipById(id);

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
    if (
      dto.frecuencia !== undefined ||
      dto.token_metodo_pago !== undefined ||
      dto.pago_automatico !== undefined
    ) {
      data.token_metodo_pago = encodeSponsorshipTokenMetadata({
        frecuencia: dto.frecuencia,
        paymentToken: dto.token_metodo_pago,
        pagoAutomatico: dto.pago_automatico,
        existingRawToken: existing.token_metodo_pago,
      });
    }

    const updated = await this.db.sponsorship.update({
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

    return enrichSponsorshipRecord(updated);
  }

  /**
   * Lists all active sponsorships for recurring billing execution.
   */
  public async listActiveSponsorships(): Promise<SponsorshipWithRelations[]> {
    const list = await this.db.sponsorship.findMany({
      where: { estado: EstadoSuscripcion.ACTIVA },
      include: {
        donante: true,
        donations: {
          orderBy: { createdAt: 'desc' },
          take: 12,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return list.map((sub) => enrichSponsorshipRecord(sub));
  }

  /**
   * Tokenizes a payment method (CARD or NEQUI) and creates a reusable Wompi Payment Source (`payment_source_id`),
   * storing it in `sponsorship.token_metodo_pago` while preserving the sponsorship's billing frequency (`MENSUAL` or `ANUAL`).
   * When `actorUser` is present (RBAC active), enforces that the caller is either the sponsorship owner or an Administrator (`ROLE_ADMIN`).
   */
  public async tokenizeSponsorshipPaymentMethod(
    sponsorshipId: string,
    input: TokenizeSponsorshipInput,
    actorUser?: SecurityUser | undefined
  ): Promise<SponsorshipWithRelations> {
    const sponsorship = await this.getSponsorshipById(sponsorshipId);

    if (actorUser) {
      const isAdmin = hasAnyRole(actorUser, getAdminRoles());
      const normalizedActorEmail = (actorUser.email || '').trim().toLowerCase();
      const normalizedDonorEmail = (sponsorship.donante?.correo || '').trim().toLowerCase();
      const isOwner =
        sponsorship.usuario_id === actorUser.id ||
        sponsorship.donante?.usuario_id === actorUser.id ||
        (normalizedActorEmail.length > 0 && normalizedActorEmail === normalizedDonorEmail);

      if (!isAdmin && !isOwner) {
        throw new ForbiddenError(
          'No tiene autorización para tokenizar o modificar el medio de pago de esta suscripción'
        );
      }
    }

    const donorEmail = sponsorship.donante?.correo || 'donante@asisco.org';

    let finalPaymentSourceId: string | null = null;

    // Case 1: Caller already has a Wompi payment_source_id
    if (input.payment_source_id !== undefined && input.payment_source_id !== null) {
      const cleanPsId = String(input.payment_source_id).trim();
      if (!cleanPsId) {
        throw new BadRequestError('payment_source_id no puede estar vacío');
      }
      finalPaymentSourceId = cleanPsId;
    } else {
      // Case 2: Tokenize card or Nequi if raw instrument details were provided, then create Payment Source in Wompi
      let instrumentToken = input.token?.trim() || '';
      let sourceType: 'CARD' | 'NEQUI' =
        input.type === 'NEQUI' || Boolean(input.phone_number) ? 'NEQUI' : 'CARD';

      if (!instrumentToken && input.card) {
        if (typeof this.wompi.tokenizeCard !== 'function') {
          throw new BadRequestError('El servicio Wompi no tiene habilitada la tokenización de tarjetas');
        }
        const tokenizedCard = await this.wompi.tokenizeCard(input.card);
        instrumentToken = tokenizedCard.id;
        sourceType = 'CARD';
      } else if (!instrumentToken && input.phone_number) {
        if (typeof this.wompi.tokenizeNequi !== 'function') {
          throw new BadRequestError('El servicio Wompi no tiene habilitada la tokenización de Nequi');
        }
        const tokenizedNequi = await this.wompi.tokenizeNequi(input.phone_number);
        instrumentToken = tokenizedNequi.id;
        sourceType = 'NEQUI';
      }

      if (!instrumentToken) {
        throw new BadRequestError(
          'Debe proporcionar payment_source_id, un token de Wompi (tok_...), los datos de la tarjeta (card) o el celular Nequi (phone_number)'
        );
      }

      if (typeof this.wompi.createPaymentSource === 'function') {
        const paymentSource = await this.wompi.createPaymentSource({
          type: sourceType,
          token: instrumentToken,
          customerEmail: donorEmail,
          acceptanceToken: input.acceptance_token,
          acceptPersonalData: input.accept_personal_data,
        });
        finalPaymentSourceId = String(paymentSource.id);
      } else {
        finalPaymentSourceId = instrumentToken;
      }
    }

    const currentMeta = decodeSponsorshipTokenMetadata(
      sponsorship.token_metodo_pago,
      sponsorship.donations
    );
    const targetFreq = input.frecuencia ?? currentMeta.frecuencia;

    const encodedToken = encodeSponsorshipTokenMetadata({
      frecuencia: targetFreq,
      paymentToken: finalPaymentSourceId,
      existingRawToken: sponsorship.token_metodo_pago,
    });

    const updated = await this.db.sponsorship.update({
      where: { id: sponsorship.id },
      data: {
        token_metodo_pago: encodedToken,
      },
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

  /**
   * Determines whether an active sponsorship is due for recurring action (automatic charge or reminder email)
   * on `referenceDate` according to its `dia_cobro`, `frecuencia` ('MENSUAL' | 'ANUAL'), and prior donation history.
   */
  public isSponsorshipDueForBilling(
    sponsorship: SponsorshipWithRelations,
    referenceDate: Date = new Date()
  ): {
    isDue: boolean;
    reason: string;
    frecuencia: SponsorshipFrequency;
    pagoAutomatico: boolean;
    hasPaymentSource: boolean;
  } {
    const meta = decodeSponsorshipTokenMetadata(
      sponsorship.token_metodo_pago,
      sponsorship.donations
    );
    const frecuencia = sponsorship.frecuencia ?? meta.frecuencia;
    const pagoAutomatico = sponsorship.pago_automatico ?? meta.pagoAutomatico;
    const hasPaymentSource = Boolean(meta.paymentSourceId);

    if (sponsorship.estado !== EstadoSuscripcion.ACTIVA) {
      return {
        isDue: false,
        reason: `La suscripción no está ACTIVA (estado actual: ${sponsorship.estado})`,
        frecuencia,
        pagoAutomatico,
        hasPaymentSource,
      };
    }

    const year = referenceDate.getUTCFullYear();
    const month = referenceDate.getUTCMonth(); // 0 - 11
    const dayOfMonth = referenceDate.getUTCDate();
    const daysInCurrentMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const effectiveBillingDay = Math.min(sponsorship.dia_cobro, daysInCurrentMonth);

    const allDonations = [...(sponsorship.donations ?? [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const validDonations = allDonations.filter(
      (d) =>
        d.estado_transaccion === EstadoTransaccion.APROBADA ||
        d.estado_transaccion === EstadoTransaccion.PENDIENTE
    );

    // Prevent multiple charge attempts on the exact same calendar day
    const alreadyAttemptedToday = allDonations.some((d) => {
      const dt = new Date(d.createdAt);
      return (
        dt.getUTCFullYear() === year &&
        dt.getUTCMonth() === month &&
        dt.getUTCDate() === dayOfMonth
      );
    });

    if (alreadyAttemptedToday) {
      return {
        isDue: false,
        reason: `Ya se registró un cobro o intento el día de hoy (${year}-${String(month + 1).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')})`,
        frecuencia,
        pagoAutomatico,
        hasPaymentSource,
      };
    }

    // Check if the most recent transaction was RECHAZADA (e.g. insufficient funds)
    // and has not yet been followed by an APROBADA or PENDIENTE transaction
    const latestDonation = allDonations[0];
    const hasUnresolvedDeclinedAttempt =
      Boolean(latestDonation) &&
      latestDonation!.estado_transaccion === EstadoTransaccion.RECHAZADA;

    if (frecuencia === 'ANUAL') {
      const alreadyBilledThisYear = validDonations.some(
        (d) => new Date(d.createdAt).getUTCFullYear() === year
      );
      if (alreadyBilledThisYear) {
        return {
          isDue: false,
          reason: `La cuota ANUAL del año ${year} ya fue procesada`,
          frecuencia,
          pagoAutomatico,
          hasPaymentSource,
        };
      }

      if (hasUnresolvedDeclinedAttempt && pagoAutomatico && hasPaymentSource) {
        return {
          isDue: true,
          reason: `Reintento automático de cobro ANUAL tras intento previo rechazado (se reintenta hasta aprobar o cancelar suscripción)`,
          frecuencia,
          pagoAutomatico,
          hasPaymentSource,
        };
      }

      const startMonth = new Date(sponsorship.fecha_inicio).getUTCMonth();
      if (month !== startMonth) {
        return {
          isDue: false,
          reason: `Suscripción ANUAL programada para el mes ${startMonth + 1} (mes actual: ${month + 1})`,
          frecuencia,
          pagoAutomatico,
          hasPaymentSource,
        };
      }

      if (dayOfMonth < effectiveBillingDay) {
        return {
          isDue: false,
          reason: `Hoy es día ${dayOfMonth} y el día de cobro ANUAL configurado es ${sponsorship.dia_cobro}`,
          frecuencia,
          pagoAutomatico,
          hasPaymentSource,
        };
      }

      return {
        isDue: true,
        reason: `Corresponde ${pagoAutomatico ? 'cobro' : 'recordatorio'} ANUAL del año ${year}`,
        frecuencia,
        pagoAutomatico,
        hasPaymentSource,
      };
    }

    // MENSUAL
    const alreadyBilledThisMonth = validDonations.some((d) => {
      const dt = new Date(d.createdAt);
      return dt.getUTCFullYear() === year && dt.getUTCMonth() === month;
    });

    if (alreadyBilledThisMonth) {
      return {
        isDue: false,
        reason: `La cuota MENSUAL de ${year}-${String(month + 1).padStart(2, '0')} ya fue procesada`,
        frecuencia,
        pagoAutomatico,
        hasPaymentSource,
      };
    }

    if (hasUnresolvedDeclinedAttempt && pagoAutomatico && hasPaymentSource) {
      return {
        isDue: true,
        reason: `Reintento automático de cobro MENSUAL tras intento previo rechazado (se reintenta hasta aprobar o cancelar suscripción)`,
        frecuencia,
        pagoAutomatico,
        hasPaymentSource,
      };
    }

    if (dayOfMonth < effectiveBillingDay) {
      return {
        isDue: false,
        reason: `Hoy es día ${dayOfMonth} y el día de cobro MENSUAL configurado es ${sponsorship.dia_cobro}`,
        frecuencia,
        pagoAutomatico,
        hasPaymentSource,
      };
    }

    return {
      isDue: true,
      reason: `Corresponde ${pagoAutomatico ? 'cobro' : 'recordatorio'} MENSUAL de ${year}-${String(month + 1).padStart(2, '0')}`,
      frecuencia,
      pagoAutomatico,
      hasPaymentSource,
    };
  }

  /**
   * Executes a recurring charge in Wompi (`POST /v1/transactions` with `payment_source_id`)
   * for a specific sponsorship, creates the corresponding `Donation` record, and emits certificates if approved.
   */
  public async chargeSponsorship(
    sponsorshipId: string,
    options?: {
      force?: boolean | undefined;
      referenceDate?: Date | undefined;
      installments?: number | undefined;
    }
  ): Promise<SponsorshipChargeResult> {
    const sponsorship = await this.getSponsorshipById(sponsorshipId);

    if (sponsorship.estado !== EstadoSuscripcion.ACTIVA) {
      throw new BadRequestError(
        `No se puede ejecutar el cobro porque la suscripción está en estado '${sponsorship.estado}'`
      );
    }

    const meta = decodeSponsorshipTokenMetadata(
      sponsorship.token_metodo_pago,
      sponsorship.donations
    );
    if (!meta.paymentSourceId) {
      throw new BadRequestError(
        'La suscripción no tiene un medio de pago tokenizado (payment_source_id) para cobro automático en Wompi'
      );
    }

    if (!options?.force) {
      const dueCheck = this.isSponsorshipDueForBilling(
        sponsorship,
        options?.referenceDate ?? new Date()
      );
      if (!dueCheck.isDue) {
        throw new BadRequestError(`Cobro periódico no ejecutable hoy: ${dueCheck.reason}`);
      }
    }

    const amountCOP = Number(sponsorship.cuota_mensual);
    if (isNaN(amountCOP) || amountCOP <= 0) {
      throw new BadRequestError('El monto de la cuota de la suscripción debe ser mayor a 0');
    }

    const donorEmail = sponsorship.donante?.correo || 'donante@asisco.org';
    const prefix = meta.frecuencia === 'ANUAL' ? 'PADAC' : 'PADC';
    const reference = this.wompi.generateReference(prefix);

    if (typeof this.wompi.createRecurringTransaction !== 'function') {
      throw new BadRequestError(
        'El servicio Wompi no tiene habilitada la creación de transacciones recurrentes'
      );
    }

    const wompiTx = await this.wompi.createRecurringTransaction({
      paymentSourceId: meta.paymentSourceId,
      amountCOP,
      customerEmail: donorEmail,
      reference,
      installments: options?.installments ?? 1,
    });

    let initiativeId: string | null = null;
    try {
      const activeInit = await this.db.fundraisingInitiative.findFirst({
        where: { estado: EstadoIniciativa.ACTIVA },
        orderBy: { createdAt: 'desc' },
      });
      if (activeInit) {
        initiativeId = activeInit.id;
      }
    } catch {
      // Proceed without initiative if lookup fails
    }

    // Create the Donation record in PENDIENTE state linked to this sponsorship
    const createdDonation = await this.db.donation.create({
      data: {
        donante_id: sponsorship.donante_id,
        usuario_id: sponsorship.usuario_id ?? sponsorship.donante?.usuario_id ?? null,
        iniciativa_id: initiativeId,
        suscripcion_id: sponsorship.id,
        monto: amountCOP,
        tipo: TipoDonacion.RECURRENTE_PADRINO,
        medio_pago: wompiTx.payment_method_type ?? 'WOMPI_RECURRENTE',
        referencia: reference,
        id_transaccion_pasarela: wompiTx.id,
        estado_transaccion: EstadoTransaccion.PENDIENTE,
        descripcion_especie: null,
        estado_entrega: null,
        requiere_certificado: true,
        fecha_autorizacion_datos: new Date(),
      },
    });

    // If Wompi already resolved the status (e.g., APPROVED or DECLINED), process transition and certificates
    let finalDonation = createdDonation;
    if (wompiTx.status && wompiTx.status !== 'PENDING') {
      const syntheticEvent: WompiWebhookEvent = {
        event: 'transaction.updated',
        data: {
          transaction: {
            ...wompiTx,
            reference,
            amount_in_cents: this.wompi.calculateAmountInCents(amountCOP),
            currency: 'COP',
          },
        },
        environment: 'test',
        signature: {
          properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
          checksum: 'recurring_charge_verified',
        },
        timestamp: Math.floor(Date.now() / 1000),
      };

      const webhookRes = await this.donations.processWompiWebhook(syntheticEvent);
      if (webhookRes.donation) {
        finalDonation = webhookRes.donation as Donation;
      }
    }

    return {
      sponsorshipId: sponsorship.id,
      frecuencia: meta.frecuencia,
      reference,
      amountCOP,
      wompiTransactionId: wompiTx.id,
      wompiStatus: wompiTx.status,
      donation: finalDonation,
    };
  }

  /**
   * Batch job / Cron runner:
   * Evaluates all active sponsorships (`MENSUAL` and `ANUAL`).
   * - If the sponsor explicitly enabled optional automatic payment (`pago_automatico === true`)
   *   AND has a tokenized Wompi payment source, executes the automatic recurring charge.
   * - Otherwise (default behavior), sends a friendly reminder email announcing the upcoming
   *   donation without debiting automatically (idempotent per billing period).
   */
  public async processDueSponsorshipsBilling(options?: {
    referenceDate?: Date | undefined;
    force?: boolean | undefined;
  }): Promise<BatchBillingExecutionSummary> {
    const refDate = options?.referenceDate ?? new Date();
    const activeList = await this.listActiveSponsorships();

    let dueCount = 0;
    let chargedCount = 0;
    let notifiedCount = 0;
    let failedCount = 0;
    const results: BatchBillingExecutionSummary['results'] = [];

    const year = refDate.getUTCFullYear();
    const month = refDate.getUTCMonth();

    for (const sub of activeList) {
      const dueCheck = this.isSponsorshipDueForBilling(sub, refDate);
      if (!options?.force && !dueCheck.isDue) {
        results.push({
          sponsorshipId: sub.id,
          frecuencia: dueCheck.frecuencia,
          status: 'SKIPPED',
          reason: dueCheck.reason,
        });
        continue;
      }

      // =========================================================================
      // [PAGO AUTOMÁTICO COMENTADO POR REQUERIMIENTO]
      // Por ahora el cron únicamente envía correos de recordatorio sin debitar
      // automáticamente. Se preserva la lógica de cobro/tokenización para uso futuro:
      /*
      if (dueCheck.pagoAutomatico && dueCheck.hasPaymentSource) {
        dueCount += 1;
        try {
          const chargeRes = await this.chargeSponsorship(sub.id, {
            force: true,
            referenceDate: refDate,
          });
          chargedCount += 1;
          results.push({
            sponsorshipId: sub.id,
            frecuencia: chargeRes.frecuencia,
            status: 'CHARGED',
            reference: chargeRes.reference,
            wompiTransactionId: chargeRes.wompiTransactionId,
          });
        } catch (err) {
          failedCount += 1;
          results.push({
            sponsorshipId: sub.id,
            frecuencia: dueCheck.frecuencia,
            status: 'FAILED',
            reason:
              err instanceof Error
                ? err.message
                : 'Error desconocido al cobrar suscripción automáticamente',
          });
        }
        continue;
      }
      */
      // =========================================================================

      // Comportamiento activo: enviar únicamente correo recordatorio sin cobro automático
      const reminderTag = `[PADRINO-REMINDER:${sub.id}:${year}-${
        dueCheck.frecuencia === 'ANUAL' ? 'ANUAL' : String(month + 1).padStart(2, '0')
      }]`;

      // Idempotency guard: avoid sending duplicate reminders in the same billing period
      if (!options?.force && typeof this.db.contributorMessage?.findFirst === 'function') {
        try {
          const alreadyReminded = await this.db.contributorMessage.findFirst({
            where: {
              donante_id: sub.donante_id,
              tipo_canal: CanalComunicacion.EMAIL,
              cuerpo: { contains: reminderTag },
            },
          });
          if (alreadyReminded) {
            results.push({
              sponsorshipId: sub.id,
              frecuencia: dueCheck.frecuencia,
              status: 'SKIPPED',
              reason: `Ya se envió el recordatorio para el período actual (${reminderTag})`,
            });
            continue;
          }
        } catch {
          // If lookup fails, proceed to notify
        }
      }

      dueCount += 1;
      try {
        const donorEmail = sub.donante?.correo;
        const donorName = sub.donante?.nombre_razon_social || 'Donante ASISCO';
        const amount = Number(sub.cuota_mensual || 0);
        const freqLabel = dueCheck.frecuencia === 'ANUAL' ? 'Anual' : 'Mensual';

        if (donorEmail) {
          const frontendBaseUrl = (
            process.env['FRONTEND_URL'] || 'http://localhost:5173'
          ).replace(/\/+$/, '');

          await notificationClient.sendPaymentReminder({
            to: donorEmail,
            donorName,
            amount,
            frequency: dueCheck.frecuencia,
            billingDay: sub.dia_cobro,
            portalUrl: `${frontendBaseUrl}/donar?tipo=padrino&amount=${amount}&frecuencia=${
              dueCheck.frecuencia === 'ANUAL' ? 'annual' : 'monthly'
            }`,
            manageUrl: `${frontendBaseUrl}/mi-cuenta?tab=padrino`,
          });

          if (typeof this.db.contributorMessage?.create === 'function') {
            try {
              await this.db.contributorMessage.create({
                data: {
                  donante_id: sub.donante_id,
                  tipo_canal: CanalComunicacion.EMAIL,
                  asunto: `Recordatorio de tu aporte a la Fundación ASISCO UP (${freqLabel})`,
                  cuerpo: `Se envió recordatorio de aporte ${freqLabel.toLowerCase()} por $${amount.toLocaleString('es-CO')} COP al correo ${donorEmail}. ${reminderTag}`,
                  estado_envio: EstadoEnvio.ENVIADO,
                  fecha_envio: refDate,
                },
              });
            } catch {
              // Do not fail notification cycle if audit log fails
            }
          }
        }

        notifiedCount += 1;
        results.push({
          sponsorshipId: sub.id,
          frecuencia: dueCheck.frecuencia,
          status: 'NOTIFIED',
          reason: `Recordatorio de aporte enviado al donante (${donorEmail || 'sin correo'})`,
        });
      } catch (err) {
        failedCount += 1;
        results.push({
          sponsorshipId: sub.id,
          frecuencia: dueCheck.frecuencia,
          status: 'FAILED',
          reason:
            err instanceof Error
              ? err.message
              : 'Error desconocido al notificar recordatorio de suscripción',
        });
      }
    }

    return {
      referenceDate: refDate.toISOString(),
      evaluatedCount: activeList.length,
      dueCount,
      chargedCount,
      notifiedCount,
      failedCount,
      results,
    };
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
        donations: {
          orderBy: { createdAt: 'desc' },
          take: 12,
        },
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

    if (
      dto.frecuencia !== undefined ||
      dto.token_metodo_pago !== undefined ||
      dto.pago_automatico !== undefined
    ) {
      data.token_metodo_pago = encodeSponsorshipTokenMetadata({
        frecuencia: dto.frecuencia,
        paymentToken: dto.token_metodo_pago,
        pagoAutomatico: dto.pago_automatico,
        existingRawToken: sponsorship.token_metodo_pago,
      });
    }

    const updated = await this.db.sponsorship.update({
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

    return enrichSponsorshipRecord(updated);
  }
}

export const sponsorshipService = new SponsorshipService();
