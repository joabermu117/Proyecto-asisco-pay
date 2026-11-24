// src/services/donation.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  EstadoTransaccion,
  EstadoEntrega,
  EstadoSuscripcion,
  EstadoIniciativa,
  TipoCertificado,
  TipoDonacion,
  type Donor,
  type Donation,
  type DonationCertificate,
  type FundraisingInitiative,
  type Sponsorship,
  type Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateDonationDTO,
  DonorDTO,
  DonationCreationResult,
  WompiCheckoutPayload,
} from '../dtos/donation.dto.js';
import type { DocumentType, PersonaType } from '../dtos/common.dto.js';
import type {
  WompiWebhookEvent,
  WompiWebhookTransaction,
  WebhookProcessingResult,
} from '../dtos/webhook.dto.js';
import { wompiService, WompiService } from './wompi.service.js';
import {
  NotFoundError,
  BadRequestError,
} from '../utils/errors.js';
import {
  DonationStrategyFactory,
  donationStrategyFactory,
} from '../strategies/donation-strategy.factory.js';
import {
  encodeSponsorshipTokenMetadata,
} from './sponsorship.service.js';

import { notificationClient } from './notification-client.service.js';
import type { ParsedPagination } from '../utils/pagination.js';

export type { WebhookProcessingResult };

export interface DonationFilter {
  donante_id?: string | undefined;
  iniciativa_id?: string | undefined;
  suscripcion_id?: string | undefined;
  tipo?: TipoDonacion | TipoDonacion[] | undefined;
  estado_transaccion?: EstadoTransaccion | undefined;
  estado_entrega?: EstadoEntrega | undefined;
  search?: string | undefined;
}

export interface DonationStats {
  total: number;
  total_monto: number;
  total_monto_anio_actual: number;
  aprobadas_count: number;
  en_especie_pendientes: number;
  por_tipo: Record<string, number>;
  por_estado: Record<string, number>;
}

export interface PublicImpactMetrics {
  total_donaciones_aprobadas: number;
  padrinos_activos: number;
  total_recaudado: number;
  total_donantes: number;
}

export interface DonationWithRelations extends Donation {
  donante?: Donor | undefined;
  donor?: Donor | undefined;
  certificates?: DonationCertificate[] | undefined;
  certificate?: DonationCertificate | undefined;
  taxCertificate?: DonationCertificate | null | undefined;
  iniciativa?: FundraisingInitiative | null | undefined;
  suscripcion?: Sponsorship | null | undefined;
  frecuencia?: 'MENSUAL' | 'ANUAL' | undefined;
  isReturningDonor?: boolean | undefined;
  previousDonationsCount?: number | undefined;
  hasSecurityAccount?: boolean | undefined;
}

export interface UpsertDonorWithHistoryResult {
  donor: Donor;
  isReturningDonor: boolean;
  previousDonationsCount: number;
}

function resolveDonationFrequency(
  reference: string,
  tipo: TipoDonacion | string,
  suscripcion?: Sponsorship | null
): 'MENSUAL' | 'ANUAL' | undefined {
  if (tipo !== TipoDonacion.RECURRENTE_PADRINO && tipo !== 'RECURRENTE_PADRINO') {
    return undefined;
  }
  const upperRef = (reference || '').toUpperCase();
  if (upperRef.startsWith('ASISCO-PADA-') || upperRef.startsWith('ASISCO-PADAC-')) {
    return 'ANUAL';
  }
  if (
    suscripcion?.token_metodo_pago &&
    suscripcion.token_metodo_pago.toUpperCase().includes('ANUAL')
  ) {
    return 'ANUAL';
  }
  return 'MENSUAL';
}

export class DonationService {
  private readonly strategyFactory: DonationStrategyFactory;

  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly wompi: WompiService = wompiService,
    strategyFactory?: DonationStrategyFactory
  ) {
    this.strategyFactory = strategyFactory ?? donationStrategyFactory;
  }

  /**
   * Checks if donor already exists and has prior donations before performing atomic upsert.
   */
  public async upsertDonorWithHistory(donorDTO: DonorDTO): Promise<UpsertDonorWithHistoryResult> {
    const docNum = donorDTO.numero_documento.trim().replace(/[\s.]/g, '');
    let existingDonorExists = false;
    let previousDonationsCount = 0;

    try {
      if (typeof this.db.donor?.findUnique === 'function') {
        const existing = await this.db.donor.findUnique({
          where: {
            tipo_documento_numero_documento: {
              tipo_documento: donorDTO.tipo_documento,
              numero_documento: docNum,
            },
          },
          include: {
            _count: {
              select: { donations: true },
            },
          },
        });

        if (existing) {
          existingDonorExists = true;
          previousDonationsCount = existing._count?.donations ?? 1;
        }
      }
    } catch {
      // Fallback if mock DB client does not support _count include
      try {
        if (typeof this.db.donor?.findUnique === 'function') {
          const existingBasic = await this.db.donor.findUnique({
            where: {
              tipo_documento_numero_documento: {
                tipo_documento: donorDTO.tipo_documento,
                numero_documento: docNum,
              },
            },
          });
          if (existingBasic) {
            existingDonorExists = true;
            previousDonationsCount = 1;
          }
        }
      } catch {
        // Proceed to standard upsert
      }
    }

    const donor = await this.upsertDonor({
      ...donorDTO,
      numero_documento: docNum,
    });

    return {
      donor,
      isReturningDonor: existingDonorExists && previousDonationsCount > 0,
      previousDonationsCount,
    };
  }

  /**
   * Atomic donor upsert by composite unique key (tipo_documento, numero_documento).
   * Ensures donor profile reuse without duplicate constraint violations.
   */
  public async upsertDonor(donorDTO: DonorDTO): Promise<Donor> {
    const docNum = donorDTO.numero_documento.trim().replace(/[\s.]/g, '');
    const email = donorDTO.correo.trim().toLowerCase();
    const name = donorDTO.nombre_razon_social.trim();
    const phone = donorDTO.celular ? donorDTO.celular.trim().replace(/[\s()-]/g, '') : null;
    const city = donorDTO.ciudad ? donorDTO.ciudad.trim() : null;
    const userId = donorDTO.usuario_id?.trim() || null;

    return this.db.donor.upsert({
      where: {
        tipo_documento_numero_documento: {
          tipo_documento: donorDTO.tipo_documento,
          numero_documento: docNum,
        },
      },
      update: {
        nombre_razon_social: name,
        correo: email,
        celular: phone,
        ciudad: city,
        ...(userId ? { usuario_id: userId } : {}),
      },
      create: {
        tipo_persona: donorDTO.tipo_persona,
        tipo_documento: donorDTO.tipo_documento,
        numero_documento: docNum,
        nombre_razon_social: name,
        correo: email,
        celular: phone,
        ciudad: city,
        usuario_id: userId,
      },
    });
  }

  /**
   * Main entrypoint for creating any donation type.
   * Upserts the donor (detecting returning donors) and executes the corresponding strategy.
   */
  public async createDonation(dto: CreateDonationDTO): Promise<DonationCreationResult> {
    if (!dto.habeas_data) {
      throw new BadRequestError('Habeas Data authorization (Law 1581 of 2012) is mandatory');
    }

    // 1. Reusable / Upserted Donor Record with prior history detection
    const { donor, isReturningDonor, previousDonationsCount } =
      await this.upsertDonorWithHistory(dto.donor);

    // 2. Resolve strategy from factory
    const strategy = this.strategyFactory.getStrategy(dto.tipo);

    // 3. Execute strategy
    const strategyResult = await strategy.execute(dto, donor, this.db);

    return {
      ...strategyResult,
      isReturningDonor,
      previousDonationsCount,
    };
  }

  /**
   * Retrieves donation details by unique Wompi reference.
   */
  public async getDonationByReference(reference: string): Promise<DonationWithRelations> {
    const donation = await this.db.donation.findUnique({
      where: { referencia: reference },
      include: {
        donante: true,
        certificates: {
          orderBy: { createdAt: 'desc' },
        },
        iniciativa: true,
        suscripcion: true,
      },
    });

    if (!donation) {
      throw new NotFoundError(`Donation with reference '${reference}' not found`);
    }

    const receiptCert =
      donation.certificates?.find(
        (c) => c.tipo_certificado === TipoCertificado.COMPROBANTE_PAGO
      ) ?? donation.certificates?.[0];
    const taxCert =
      donation.certificates?.find(
        (c) => c.tipo_certificado === TipoCertificado.CERTIFICADO_TRIBUTARIO
      ) ?? null;

    let previousDonationsCount = 0;
    if (donation.donante_id) {
      previousDonationsCount = await this.db.donation.count({
        where: {
          donante_id: donation.donante_id,
          id: { not: donation.id },
        },
      });
    }

    const isReturningDonor = previousDonationsCount > 0;
    const hasSecurityAccount = Boolean(
      donation.donante?.usuario_id || donation.usuario_id
    );
    const frecuencia = resolveDonationFrequency(
      donation.referencia,
      donation.tipo,
      donation.suscripcion
    );

    return {
      ...donation,
      donor: donation.donante,
      ...(receiptCert ? { certificate: receiptCert } : {}),
      ...(taxCert ? { taxCertificate: taxCert } : {}),
      ...(frecuencia ? { frecuencia } : {}),
      previousDonationsCount,
      isReturningDonor,
      hasSecurityAccount,
    };
  }

  /**
   * Retrieves donation details by primary key ID.
   */
  public async getDonationById(id: string): Promise<DonationWithRelations> {
    const donation = await this.db.donation.findUnique({
      where: { id },
      include: {
        donante: true,
        certificates: {
          orderBy: { createdAt: 'desc' },
        },
        iniciativa: true,
        suscripcion: true,
      },
    });

    if (!donation) {
      throw new NotFoundError(`Donation with ID '${id}' not found`);
    }

    const receiptCert =
      donation.certificates?.find(
        (c) => c.tipo_certificado === TipoCertificado.COMPROBANTE_PAGO
      ) ?? donation.certificates?.[0];
    const taxCert =
      donation.certificates?.find(
        (c) => c.tipo_certificado === TipoCertificado.CERTIFICADO_TRIBUTARIO
      ) ?? null;
    const frecuencia = resolveDonationFrequency(
      donation.referencia,
      donation.tipo,
      donation.suscripcion
    );

    return {
      ...donation,
      donor: donation.donante,
      ...(receiptCert ? { certificate: receiptCert } : {}),
      ...(taxCert ? { taxCertificate: taxCert } : {}),
      ...(frecuencia ? { frecuencia } : {}),
    };
  }

  private buildDonationWhere(filter?: DonationFilter): Prisma.DonationWhereInput {
    const where: Prisma.DonationWhereInput = {};

    if (filter?.donante_id) where.donante_id = filter.donante_id;
    if (filter?.iniciativa_id) where.iniciativa_id = filter.iniciativa_id;
    if (filter?.suscripcion_id) where.suscripcion_id = filter.suscripcion_id;
    if (filter?.tipo) {
      if (Array.isArray(filter.tipo)) {
        const firstTipo = filter.tipo[0];
        if (filter.tipo.length === 1 && firstTipo) {
          where.tipo = firstTipo;
        } else if (filter.tipo.length > 1) {
          where.tipo = { in: filter.tipo };
        }
      } else {
        where.tipo = filter.tipo;
      }
    }
    if (filter?.estado_transaccion) where.estado_transaccion = filter.estado_transaccion;
    if (filter?.estado_entrega) where.estado_entrega = filter.estado_entrega;
    if (filter?.search && filter.search.trim()) {
      const q = filter.search.trim();
      where.OR = [
        { referencia: { contains: q, mode: 'insensitive' } },
        { descripcion_especie: { contains: q, mode: 'insensitive' } },
        { donante: { nombre_razon_social: { contains: q, mode: 'insensitive' } } },
      ];
    }

    return where;
  }

  /**
   * Lists donations with optional filtering by donor, initiative, sponsorship, type, status, or search query.
   * Supports opt-in pagination: returns { data, total } when pagination.isPaginated is true, otherwise returns full array.
   */
  public async getAllDonations(
    filter?: DonationFilter,
    pagination?: ParsedPagination
  ): Promise<{ data: DonationWithRelations[]; total: number } | DonationWithRelations[]> {
    const where = this.buildDonationWhere(filter);

    if (pagination?.isPaginated) {
      const [data, total] = await Promise.all([
        this.db.donation.findMany({
          where,
          include: {
            donante: true,
            iniciativa: true,
            suscripcion: true,
            certificates: {
              orderBy: { createdAt: 'desc' },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
        }),
        this.db.donation.count({ where }),
      ]);
      return { data, total };
    }

    return this.db.donation.findMany({
      where,
      include: {
        donante: true,
        iniciativa: true,
        suscripcion: true,
        certificates: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Aggregates financial and distribution KPIs for donations.
   */
  public async getDonationsStats(filter?: DonationFilter): Promise<DonationStats> {
    const where = this.buildDonationWhere(filter);
    const startOfCurrentYear = new Date(new Date().getFullYear(), 0, 1);

    const [
      total,
      approvedAgg,
      approvedCurrentYearAgg,
      inKindPendingCount,
      tipoGroup,
      estadoGroup,
    ] = await Promise.all([
      this.db.donation.count({ where }),
      this.db.donation.aggregate({
        where: {
          ...where,
          estado_transaccion: EstadoTransaccion.APROBADA,
        },
        _sum: { monto: true },
        _count: { id: true },
      }),
      this.db.donation.aggregate({
        where: {
          ...where,
          estado_transaccion: EstadoTransaccion.APROBADA,
          createdAt: { gte: startOfCurrentYear },
        },
        _sum: { monto: true },
      }),
      this.db.donation.count({
        where: {
          ...where,
          tipo: TipoDonacion.EN_ESPECIE,
          estado_transaccion: EstadoTransaccion.PENDIENTE,
        },
      }),
      this.db.donation.groupBy({
        by: ['tipo'],
        where,
        _count: { id: true },
      }),
      this.db.donation.groupBy({
        by: ['estado_transaccion'],
        where,
        _count: { id: true },
      }),
    ]);

    const por_tipo: Record<string, number> = {
      MONETARIA: 0,
      EN_ESPECIE: 0,
      RECURRENTE_PADRINO: 0,
    };
    for (const g of tipoGroup) {
      por_tipo[g.tipo] = g._count.id;
    }

    const por_estado: Record<string, number> = {
      PENDIENTE: 0,
      APROBADA: 0,
      RECHAZADA: 0,
      ENTREGADA: 0,
      ANULADA: 0,
    };
    for (const g of estadoGroup) {
      por_estado[g.estado_transaccion] = g._count.id;
    }

    return {
      total,
      total_monto: Number(approvedAgg._sum.monto ?? 0),
      total_monto_anio_actual: Number(approvedCurrentYearAgg._sum.monto ?? 0),
      aprobadas_count: approvedAgg._count.id,
      en_especie_pendientes: inKindPendingCount,
      por_tipo,
      por_estado,
    };
  }

  /**
   * Returns aggregated, non-sensitive public impact metrics for the landing page.
   */
  public async getPublicImpact(): Promise<PublicImpactMetrics> {
    const [approvedAgg, activeSponsorships, totalDonors] = await Promise.all([
      this.db.donation.aggregate({
        where: { estado_transaccion: EstadoTransaccion.APROBADA },
        _sum: { monto: true },
        _count: { id: true },
      }),
      this.db.sponsorship.count({
        where: { estado: EstadoSuscripcion.ACTIVA },
      }),
      this.db.donor.count(),
    ]);

    return {
      total_donaciones_aprobadas: approvedAgg._count.id,
      padrinos_activos: activeSponsorships,
      total_recaudado: Number(approvedAgg._sum.monto ?? 0),
      total_donantes: totalDonors,
    };
  }

  /**
   * Updates the delivery status (estado_entrega) of an in-kind (EN_ESPECIE) donation.
   */
  public async updateDeliveryStatus(
    id: string,
    estadoEntrega: EstadoEntrega
  ): Promise<DonationWithRelations> {
    const existing = await this.getDonationById(id);

    if (existing.tipo !== TipoDonacion.EN_ESPECIE) {
      throw new BadRequestError(
        'Delivery status (estado_entrega) can only be updated on EN_ESPECIE donations'
      );
    }

    const data: Prisma.DonationUpdateInput = {
      estado_entrega: estadoEntrega,
    };

    if (estadoEntrega === EstadoEntrega.ENTREGADO_COMUNIDAD) {
      data.estado_transaccion = EstadoTransaccion.ENTREGADA;
    } else if (estadoEntrega === EstadoEntrega.CANCELADO) {
      data.estado_transaccion = EstadoTransaccion.ANULADA;
    }

    return this.db.donation.update({
      where: { id },
      data,
      include: {
        donante: true,
        iniciativa: true,
        suscripcion: true,
        certificates: true,
      },
    });
  }

  /**
   * Generates a signed Wompi checkout payload (reference + SHA-256 integrity signature)
   * WITHOUT creating any record in the database.
   * The actual Donor, Donation, Sponsorship, and Certificates are only created when Wompi confirms
   * the payment as APPROVED (via Webhook or direct API verification), preventing false/abandoned donations.
   */
  public prepareCheckoutSession(params: {
    monto: number;
    tipo?: 'MONETARIA' | 'RECURRENTE_PADRINO' | undefined;
    frecuencia?: 'MENSUAL' | 'ANUAL' | undefined;
    pago_automatico?: boolean | undefined;
    requiere_certificado?: boolean | undefined;
    redirectUrl?: string | undefined;
  }): {
    checkout: WompiCheckoutPayload;
    reference: string;
    tipo: 'MONETARIA' | 'RECURRENTE_PADRINO';
    frecuencia?: 'MENSUAL' | 'ANUAL' | undefined;
    pago_automatico?: boolean | undefined;
    monto: number;
    requiere_certificado: boolean;
  } {
    const monto = Number(params.monto);
    if (isNaN(monto) || monto <= 0) {
      throw new BadRequestError('Donation amount (monto) must be greater than 0');
    }

    const tipo =
      params.tipo === 'RECURRENTE_PADRINO' ? 'RECURRENTE_PADRINO' : 'MONETARIA';
    const requiereCertificado = params.requiere_certificado !== false;
    const frecuencia: 'MENSUAL' | 'ANUAL' | undefined =
      tipo === 'RECURRENTE_PADRINO'
        ? params.frecuencia === 'ANUAL'
          ? 'ANUAL'
          : 'MENSUAL'
        : undefined;
    const pagoAutomatico =
      tipo === 'RECURRENTE_PADRINO' ? Boolean(params.pago_automatico) : false;

    const prefix =
      tipo === 'RECURRENTE_PADRINO'
        ? frecuencia === 'ANUAL'
          ? pagoAutomatico
            ? requiereCertificado
              ? 'PADAAUC'
              : 'PADAAU'
            : requiereCertificado
              ? 'PADAC'
              : 'PADA'
          : pagoAutomatico
            ? requiereCertificado
              ? 'PADAUC'
              : 'PADAU'
            : requiereCertificado
              ? 'PADC'
              : 'PAD'
        : requiereCertificado
        ? 'MONC'
        : 'MON';

    const reference = this.wompi.generateReference(prefix);
    const checkout = this.wompi.buildCheckoutPayload(
      reference,
      monto,
      params.redirectUrl
    );

    return {
      checkout,
      reference,
      tipo,
      ...(frecuencia ? { frecuencia, pago_automatico: pagoAutomatico } : {}),
      monto,
      requiere_certificado: requiereCertificado,
    };
  }

  /**
   * Extracts and normalizes donor information collected directly by Wompi Web Checkout
   * (`transaction.customer_data` and `transaction.customer_email`).
   */
  public extractDonorFromWompiTransaction(
    transaction: WompiWebhookTransaction
  ): DonorDTO {
    const customerData = transaction.customer_data ?? {};
    const validDocTypes = new Set<string>([
      'CC',
      'CE',
      'NIT',
      'PP',
      'PASAPORTE',
      'TI',
      'DNI',
    ]);

    const rawDocType =
      typeof customerData.legal_id_type === 'string'
        ? customerData.legal_id_type.trim().toUpperCase()
        : 'CC';
    const tipo_documento: DocumentType = validDocTypes.has(rawDocType)
      ? (rawDocType as DocumentType)
      : 'CC';

    const tipo_persona: PersonaType =
      tipo_documento === 'NIT' ? 'JURIDICA' : 'NATURAL';

    const rawLegalId =
      typeof customerData.legal_id === 'string'
        ? customerData.legal_id.trim().replace(/[\s.]/g, '')
        : '';
    const fallbackDoc = transaction.id
      ? transaction.id.replace(/[^A-Za-z0-9]/g, '').slice(-12)
      : String(Date.now()).slice(-10);
    const numero_documento =
      rawLegalId.length >= 4 ? rawLegalId.slice(0, 20) : fallbackDoc;

    const rawFullName =
      typeof customerData.full_name === 'string' &&
      customerData.full_name.trim().length >= 2
        ? customerData.full_name.trim()
        : 'Donante ASISCO';

    const rawEmail =
      typeof transaction.customer_email === 'string' &&
      transaction.customer_email.includes('@')
        ? transaction.customer_email.trim().toLowerCase()
        : 'donante@asisco.org';

    const rawPhone =
      typeof customerData.phone_number === 'string'
        ? customerData.phone_number.trim().replace(/[\s()-]/g, '')
        : '';

    return {
      tipo_persona,
      tipo_documento,
      numero_documento,
      nombre_razon_social: rawFullName,
      correo: rawEmail,
      celular: rawPhone || '3000000000',
      ciudad: 'Manizales',
    };
  }

  /**
   * Processes verified Wompi webhook event with strict idempotency and atomic mutations.
   * If the donation was initiated directly via Wompi Checkout without pre-saving to the DB,
   * creates the Donor, Donation, Sponsorship (if recurring), and Certificates ONLY when APPROVED.
   */
  public async processWompiWebhook(event: WompiWebhookEvent): Promise<WebhookProcessingResult> {
    const transaction = event?.data?.transaction;
    if (!transaction || !transaction.reference) {
      throw new BadRequestError('Invalid webhook event payload: missing transaction reference');
    }

    const reference = transaction.reference;

    // Resolve Target State from Gateway Status
    let targetStatus: EstadoTransaccion;
    switch (transaction.status) {
      case 'APPROVED':
        targetStatus = EstadoTransaccion.APROBADA;
        break;
      case 'DECLINED':
      case 'ERROR':
        targetStatus = EstadoTransaccion.RECHAZADA;
        break;
      case 'VOIDED':
        targetStatus = EstadoTransaccion.ANULADA;
        break;
      case 'PENDING':
      default:
        targetStatus = EstadoTransaccion.PENDIENTE;
        break;
    }

    // 1. Query current donation record
    const donation = await this.db.donation.findUnique({
      where: { referencia: reference },
      include: { certificates: true },
    });

    // 1b. Direct Wompi Checkout Flow: donation does not exist in DB yet
    if (!donation) {
      const isDirectCheckoutRef =
        /^ASISCO-(MONC|PADC|PADAC|MON|PAD|PADA)-\d+-[0-9A-F]{6}$/i.test(reference) ||
        Boolean(transaction.customer_data);
      const canPersistDonor = typeof this.db.donor?.upsert === 'function';

      if (!isDirectCheckoutRef || !canPersistDonor) {
        throw new NotFoundError(
          `Donation with reference '${reference}' not found for webhook processing`
        );
      }

      // Only persist in DB when the payment is APPROVED in Wompi (no false/declined donations)
      if (targetStatus !== EstadoTransaccion.APROBADA) {
        return {
          success: true,
          processed: false,
          reference,
          status: targetStatus,
          message: `Transaction ${reference} is ${transaction.status}. Only APPROVED transactions are persisted.`,
        };
      }

      if (transaction.currency !== 'COP') {
        throw new BadRequestError(
          `Transaction currency mismatch: received '${transaction.currency}', expected 'COP'`
        );
      }

      const montoCOP = Math.round(Number(transaction.amount_in_cents || 0)) / 100;
      if (montoCOP <= 0) {
        throw new BadRequestError('Approved transaction amount must be greater than 0');
      }

      const donorDTO = this.extractDonorFromWompiTransaction(transaction);
      const { donor } = await this.upsertDonorWithHistory(donorDTO);

      const upperRef = reference.toUpperCase();
      const meta =
        typeof this.wompi.parseReferenceMetadata === 'function'
          ? this.wompi.parseReferenceMetadata(reference)
          : {
              tipo: upperRef.startsWith('ASISCO-PAD')
                ? ('RECURRENTE_PADRINO' as const)
                : ('MONETARIA' as const),
              frecuencia:
                upperRef.startsWith('ASISCO-PADA-') || upperRef.startsWith('ASISCO-PADAC-')
                  ? ('ANUAL' as const)
                  : ('MENSUAL' as const),
              requiereCertificado:
                upperRef.startsWith('ASISCO-MONC-') ||
                upperRef.startsWith('ASISCO-PADC-') ||
                upperRef.startsWith('ASISCO-PADAC-'),
            };

      const createdResult = await this.db.$transaction(
        async (tx) => {
          // Concurrency guard: check if another concurrent request already created this donation
          const existingInTx =
            typeof tx.donation?.findUnique === 'function'
              ? await tx.donation.findUnique({
                  where: { referencia: reference },
                  include: { certificates: true, donante: true, iniciativa: true },
                })
              : null;

          if (existingInTx) {
            return {
              idempotentSkip: true,
              updatedDonation: existingInTx,
              certificate:
                existingInTx.certificates?.find(
                  (c) => c.tipo_certificado === TipoCertificado.COMPROBANTE_PAGO
                ) ??
                existingInTx.certificates?.[0] ??
                null,
              taxCertificate:
                existingInTx.certificates?.find(
                  (c) => c.tipo_certificado === TipoCertificado.CERTIFICADO_TRIBUTARIO
                ) ?? null,
            };
          }

          let sponsorshipId: string | null = null;
          if (meta.tipo === 'RECURRENTE_PADRINO' && typeof tx.sponsorship?.create === 'function') {
            const rawPaymentSourceId = (transaction as unknown as Record<string, unknown>)['payment_source_id'];
            const sponsorship = await tx.sponsorship.create({
              data: {
                donante_id: donor.id,
                usuario_id: donor.usuario_id ?? null,
                cuota_mensual: montoCOP,
                dia_cobro: new Date().getDate(),
                estado: EstadoSuscripcion.ACTIVA,
                token_metodo_pago: encodeSponsorshipTokenMetadata({
                  frecuencia: meta.frecuencia,
                  pagoAutomatico: Boolean(
                    'pagoAutomatico' in meta ? meta.pagoAutomatico : false
                  ),
                  paymentToken:
                    rawPaymentSourceId !== undefined && rawPaymentSourceId !== null
                      ? String(rawPaymentSourceId)
                      : null,
                }),
                fecha_inicio: new Date(),
              },
            });
            sponsorshipId = sponsorship.id;
          }

          let initiativeId: string | null = null;
          try {
            const activeInit = await tx.fundraisingInitiative.findFirst({
              where: { estado: EstadoIniciativa.ACTIVA },
              orderBy: { createdAt: 'desc' },
            });
            if (activeInit) {
              initiativeId = activeInit.id;
            }
          } catch {
            // fallback
          }

          const newDonation = await tx.donation.create({
            data: {
              donante_id: donor.id,
              usuario_id: donor.usuario_id ?? null,
              iniciativa_id: initiativeId,
              suscripcion_id: sponsorshipId,
              monto: montoCOP,
              tipo:
                meta.tipo === 'RECURRENTE_PADRINO'
                  ? TipoDonacion.RECURRENTE_PADRINO
                  : TipoDonacion.MONETARIA,
              medio_pago: transaction.payment_method_type ?? 'WOMPI',
              referencia: reference,
              id_transaccion_pasarela: transaction.id,
              estado_transaccion: EstadoTransaccion.APROBADA,
              descripcion_especie: null,
              estado_entrega: null,
              requiere_certificado: meta.requiereCertificado,
              fecha_autorizacion_datos: new Date(),
            },
            include: {
              donante: true,
              iniciativa: true,
              certificates: true,
            },
          });

          if (initiativeId && montoCOP > 0) {
            try {
              await tx.fundraisingInitiative.update({
                where: { id: initiativeId },
                data: {
                  monto_recaudado: {
                    increment: montoCOP,
                  },
                },
              });
            } catch {
              // Ignore if initiative update fails
            }
          }

          const certNumber = `CERT-${Date.now()}-${reference.slice(-6).replace(/[^A-Z0-9]/gi, '').toUpperCase()}`;
          const certificate = await tx.donationCertificate.create({
            data: {
              donacion_id: newDonation.id,
              donante_id: donor.id,
              tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
              numero_consecutivo: certNumber,
              url_archivo: null,
              firmado_por_contador: false,
              fecha_emision: new Date(),
            },
          });

          let taxCertificate: DonationCertificate | null = null;
          if (meta.requiereCertificado) {
            const taxCertNumber = `TRIB-${Date.now()}-${reference.slice(-6).replace(/[^A-Z0-9]/gi, '').toUpperCase()}`;
            taxCertificate = await tx.donationCertificate.create({
              data: {
                donacion_id: newDonation.id,
                donante_id: donor.id,
                tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
                numero_consecutivo: taxCertNumber,
                url_archivo: null,
                firmado_por_contador: false,
                fecha_emision: new Date(),
              },
            });
          }

          return {
            idempotentSkip: false,
            updatedDonation: newDonation,
            certificate,
            taxCertificate,
          };
        },
        { maxWait: 10000, timeout: 20000 }
      );

      if (!createdResult.idempotentSkip) {
        void this.dispatchDonationApprovedNotifications(
          createdResult.updatedDonation,
          createdResult.certificate
        );
      }

      return {
        success: true,
        processed: !createdResult.idempotentSkip,
        idempotentSkip: createdResult.idempotentSkip,
        reference,
        status: EstadoTransaccion.APROBADA,
        certificateIssued: !!createdResult.certificate,
        message: `Approved Wompi transaction ${reference} recorded and certificates issued.`,
        donation: createdResult.updatedDonation,
        certificate: createdResult.certificate,
        taxCertificate: createdResult.taxCertificate,
      };
    }

    // In-kind protection
    if (donation.tipo === 'EN_ESPECIE' || (donation.tipo as string) === TipoDonacion.EN_ESPECIE) {
      throw new BadRequestError('In-kind donations cannot be processed via payment gateway webhooks');
    }

    // Underpayment and currency protection
    if (targetStatus === EstadoTransaccion.APROBADA && donation.monto !== null && donation.monto !== undefined) {
      const expectedCents = Math.round(Number(donation.monto) * 100);
      if (transaction.amount_in_cents !== expectedCents) {
        throw new BadRequestError(
          `Transaction amount mismatch: received ${transaction.amount_in_cents} cents, expected ${expectedCents} cents`
        );
      }
      if (transaction.currency !== 'COP') {
        throw new BadRequestError(`Transaction currency mismatch: received '${transaction.currency}', expected 'COP'`);
      }
    }

    // If still pending, acknowledge without modifying
    if (targetStatus === EstadoTransaccion.PENDIENTE) {
      return {
        success: true,
        processed: false,
        reference,
        status: EstadoTransaccion.PENDIENTE,
        message: `Transaction ${reference} status is PENDING. No state change needed.`,
        donation,
      };
    }

    // 3. Atomic Database Mutation with Concurrency Protection
    const terminalStates: EstadoTransaccion[] = [
      EstadoTransaccion.APROBADA,
      EstadoTransaccion.RECHAZADA,
      EstadoTransaccion.ANULADA,
    ];

    if (terminalStates.includes(donation.estado_transaccion)) {
      return {
        success: true,
        processed: false,
        idempotentSkip: true,
        reference,
        status: donation.estado_transaccion,
        message: `Transaction ${reference} is already in terminal state (${donation.estado_transaccion}). Idempotent skip.`,
        donation,
        certificate: donation.certificates?.[0] ?? null,
      };
    }

    const mutationResult = await this.db.$transaction(
      async (tx) => {
        // Re-query within transaction for atomic serialization and check terminal state
        const currentDonation =
          typeof tx.donation?.findUnique === 'function'
            ? (await tx.donation.findUnique({
                where: { referencia: reference },
                include: { certificates: true, donante: true, iniciativa: true },
              })) ?? donation
            : donation;

        if (!currentDonation) {
          throw new NotFoundError(`Donation with ID '${donation.id}' not found in transaction`);
        }

        if (terminalStates.includes(currentDonation.estado_transaccion)) {
          return {
            idempotentSkip: true,
            updatedDonation: currentDonation,
            certificate: currentDonation.certificates?.[0] ?? null,
            taxCertificate: null,
          };
        }

        // A. Update donation state
        const updatedDonation = await tx.donation.update({
          where: { id: currentDonation.id },
          data: {
            estado_transaccion: targetStatus,
            id_transaccion_pasarela: transaction.id,
            medio_pago: transaction.payment_method_type ?? currentDonation.medio_pago,
          },
          include: {
            donante: true,
            iniciativa: true,
            certificates: true,
          },
        });

        let certificate: DonationCertificate | null = null;
        let taxCertificate: DonationCertificate | null = null;

        // B. Post-Approval Operations: Accrue Initiative & Generate Certificate
        if (targetStatus === EstadoTransaccion.APROBADA) {
          // Increment initiative funds if associated, or associate to current active initiative
          let targetInitiativeId = updatedDonation.iniciativa_id;

          if (!targetInitiativeId && updatedDonation.monto && Number(updatedDonation.monto) > 0) {
            try {
              const activeInit = await tx.fundraisingInitiative.findFirst({
                where: { estado: EstadoIniciativa.ACTIVA },
                orderBy: { createdAt: 'desc' },
              });
              if (activeInit) {
                targetInitiativeId = activeInit.id;
                await tx.donation.update({
                  where: { id: updatedDonation.id },
                  data: { iniciativa_id: activeInit.id },
                });
              }
            } catch {
              // fallback
            }
          }

          if (targetInitiativeId && updatedDonation.monto && Number(updatedDonation.monto) > 0) {
            try {
              const init = await tx.fundraisingInitiative.findUnique({
                where: { id: targetInitiativeId },
              });
              if (init) {
                await tx.fundraisingInitiative.update({
                  where: { id: targetInitiativeId },
                  data: {
                    monto_recaudado: {
                      increment: updatedDonation.monto,
                    },
                  },
                });
              }
            } catch {
              // Ignore if initiative table constraint differs
            }
          }

          // Generate immediate payment certificate
          const certNumber = `CERT-${Date.now()}-${updatedDonation.referencia.slice(-6).toUpperCase()}`;
          certificate = await tx.donationCertificate.create({
            data: {
              donacion_id: updatedDonation.id,
              donante_id: updatedDonation.donante_id,
              tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
              numero_consecutivo: certNumber,
              url_archivo: null,
              firmado_por_contador: false,
              fecha_emision: new Date(),
            },
          });

          // Also create pending tax certificate if requested by donor
          if (updatedDonation.requiere_certificado) {
            const taxCertNumber = `TRIB-${Date.now()}-${updatedDonation.referencia.slice(-6).toUpperCase()}`;
            taxCertificate = await tx.donationCertificate.create({
              data: {
                donacion_id: updatedDonation.id,
                donante_id: updatedDonation.donante_id,
                tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
                numero_consecutivo: taxCertNumber,
                url_archivo: null,
                firmado_por_contador: false,
                fecha_emision: new Date(),
              },
            });
          }
        }

        return {
          idempotentSkip: false,
          updatedDonation,
          certificate,
          taxCertificate,
        };
      },
      { maxWait: 10000, timeout: 20000 }
    );

    if (mutationResult.idempotentSkip) {
      return {
        success: true,
        processed: false,
        idempotentSkip: true,
        reference,
        status: mutationResult.updatedDonation.estado_transaccion,
        message: `Transaction ${reference} is already in terminal state (${mutationResult.updatedDonation.estado_transaccion}). Idempotent skip.`,
        donation: mutationResult.updatedDonation,
        certificate: mutationResult.certificate,
      };
    }

    if (targetStatus === EstadoTransaccion.APROBADA) {
      void this.dispatchDonationApprovedNotifications(
        mutationResult.updatedDonation,
        mutationResult.certificate
      );
    }

    return {
      success: true,
      processed: true,
      reference,
      status: targetStatus,
      certificateIssued: !!mutationResult.certificate,
      message: `Transaction ${reference} processed successfully. Status: ${targetStatus}`,
      donation: mutationResult.updatedDonation,
      certificate: mutationResult.certificate,
      taxCertificate: mutationResult.taxCertificate,
    };
  }

  /**
   * Builds a transient (non-persisted) donation preview from a Wompi transaction
   * when the transaction is still PENDING or DECLINED/VOIDED, so the UI can display
   * the payment result without polluting the database with unapproved donations.
   */
  private buildTransientGatewayPreview(wompiTx: WompiWebhookTransaction): DonationWithRelations {
    const donorDTO = this.extractDonorFromWompiTransaction(wompiTx);
    const upperRef = wompiTx.reference.toUpperCase();
    const meta =
      typeof this.wompi.parseReferenceMetadata === 'function'
        ? this.wompi.parseReferenceMetadata(wompiTx.reference)
        : {
            tipo: upperRef.startsWith('ASISCO-PAD')
              ? ('RECURRENTE_PADRINO' as const)
              : ('MONETARIA' as const),
            frecuencia:
              upperRef.startsWith('ASISCO-PADA-') || upperRef.startsWith('ASISCO-PADAC-')
                ? ('ANUAL' as const)
                : ('MENSUAL' as const),
            requiereCertificado:
              upperRef.startsWith('ASISCO-MONC-') ||
              upperRef.startsWith('ASISCO-PADC-') ||
              upperRef.startsWith('ASISCO-PADAC-'),
          };

    let targetStatus: EstadoTransaccion = EstadoTransaccion.PENDIENTE;
    if (wompiTx.status === 'DECLINED' || wompiTx.status === 'ERROR') {
      targetStatus = EstadoTransaccion.RECHAZADA;
    } else if (wompiTx.status === 'VOIDED') {
      targetStatus = EstadoTransaccion.ANULADA;
    }

    const montoCOP = Math.round(Number(wompiTx.amount_in_cents || 0)) / 100;
    const now = wompiTx.created_at ? new Date(wompiTx.created_at) : new Date();

    const transientDonor = {
      id: '',
      usuario_id: null,
      tipo_persona: donorDTO.tipo_persona,
      tipo_documento: donorDTO.tipo_documento,
      numero_documento: donorDTO.numero_documento,
      nombre_razon_social: donorDTO.nombre_razon_social,
      correo: donorDTO.correo,
      celular: donorDTO.celular,
      ciudad: donorDTO.ciudad,
      createdAt: now,
      updatedAt: now,
    } as unknown as Donor;

    return {
      id: '',
      donante_id: '',
      usuario_id: null,
      iniciativa_id: null,
      suscripcion_id: null,
      monto: montoCOP as unknown as Prisma.Decimal,
      tipo:
        meta.tipo === 'RECURRENTE_PADRINO'
          ? TipoDonacion.RECURRENTE_PADRINO
          : TipoDonacion.MONETARIA,
      ...(meta.frecuencia ? { frecuencia: meta.frecuencia } : {}),
      medio_pago: wompiTx.payment_method_type ?? 'WOMPI',
      referencia: wompiTx.reference,
      id_transaccion_pasarela: wompiTx.id,
      estado_transaccion: targetStatus,
      descripcion_especie: null,
      estado_entrega: null,
      requiere_certificado: meta.requiereCertificado,
      fecha_autorizacion_datos: now,
      createdAt: now,
      updatedAt: now,
      donante: transientDonor,
      donor: transientDonor,
      certificates: [],
      previousDonationsCount: 0,
      isReturningDonor: false,
      hasSecurityAccount: false,
    };
  }

  /**
   * Synchronizes a donation's status directly against the Wompi REST API using either the
   * Wompi transaction ID (appended as ?id=... on redirectUrl) or the internal business reference.
   * Only APPROVED transactions are created/persisted in the database.
   */
  public async syncDonationWithWompi(params: {
    transactionId?: string | undefined;
    reference?: string | undefined;
  }): Promise<DonationWithRelations> {
    const cleanTxId = params.transactionId?.trim() || '';
    const cleanRef = params.reference?.trim() || '';

    if (!cleanTxId && !cleanRef) {
      throw new BadRequestError(
        'Either Wompi transactionId or internal donation reference is required to synchronize payment status'
      );
    }

    // 1. If a Wompi transaction ID is provided, query Wompi API directly by ID
    if (cleanTxId && typeof this.wompi.fetchTransactionById === 'function') {
      const wompiTx = await this.wompi.fetchTransactionById(cleanTxId);
      if (wompiTx && wompiTx.reference) {
        if (wompiTx.status === 'APPROVED') {
          const syntheticEvent: WompiWebhookEvent = {
            event: 'transaction.updated',
            data: {
              transaction: wompiTx,
            },
            environment: 'test',
            signature: {
              properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
              checksum: 'verified_via_wompi_api',
            },
            timestamp: Math.floor(Date.now() / 1000),
          };

          await this.processWompiWebhook(syntheticEvent);
          return this.getDonationByReference(wompiTx.reference);
        }

        // For non-approved transactions, check if a legacy pre-created record exists; otherwise return transient preview without saving to DB
        const existing = await this.db.donation.findUnique({
          where: { referencia: wompiTx.reference },
        });

        if (!existing) {
          return this.buildTransientGatewayPreview(wompiTx);
        }

        if (wompiTx.status === 'PENDING') {
          return this.getDonationByReference(wompiTx.reference);
        }

        const syntheticEvent: WompiWebhookEvent = {
          event: 'transaction.updated',
          data: {
            transaction: wompiTx,
          },
          environment: 'test',
          signature: {
            properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
            checksum: 'verified_via_wompi_api',
          },
          timestamp: Math.floor(Date.now() / 1000),
        };

        await this.processWompiWebhook(syntheticEvent);
        return this.getDonationByReference(wompiTx.reference);
      }
    }

    // 2. Fallback / Reference-based synchronization
    if (cleanRef) {
      const existingInDb = await this.db.donation.findUnique({
        where: { referencia: cleanRef },
      });

      if (
        existingInDb &&
        existingInDb.estado_transaccion !== EstadoTransaccion.PENDIENTE
      ) {
        return this.getDonationByReference(cleanRef);
      }

      let matchedTx: WompiWebhookTransaction | null = null;

      if (
        existingInDb?.id_transaccion_pasarela &&
        !existingInDb.id_transaccion_pasarela.startsWith('wompi_sim_') &&
        typeof this.wompi.fetchTransactionById === 'function'
      ) {
        matchedTx = await this.wompi.fetchTransactionById(existingInDb.id_transaccion_pasarela);
      }

      if (!matchedTx && typeof this.wompi.fetchTransactionsByReference === 'function') {
        const txs = await this.wompi.fetchTransactionsByReference(cleanRef);
        if (txs.length > 0) {
          matchedTx = txs.find((t) => t.status === 'APPROVED') ?? txs[0] ?? null;
        }
      }

      if (matchedTx) {
        if (matchedTx.status === 'APPROVED') {
          const syntheticEvent: WompiWebhookEvent = {
            event: 'transaction.updated',
            data: {
              transaction: matchedTx,
            },
            environment: 'test',
            signature: {
              properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
              checksum: 'verified_via_wompi_api',
            },
            timestamp: Math.floor(Date.now() / 1000),
          };

          await this.processWompiWebhook(syntheticEvent);
          return this.getDonationByReference(cleanRef);
        }

        if (!existingInDb) {
          return this.buildTransientGatewayPreview(matchedTx);
        }
      }

      if (existingInDb) {
        return this.getDonationByReference(cleanRef);
      }
    }

    throw new NotFoundError(
      `No donation found matching Wompi transaction '${cleanTxId || cleanRef}'`
    );
  }

  /**
   * PROVISIONAL SANDBOX HELPER (Pre-Wompi Credentials):
   * Simulates Wompi gateway status transition for a donation by reference.
   * When transitioning from PENDIENTE to APPROVED or DECLINED, delegates directly to
   * processWompiWebhook so the exact production webhook logic is exercised.
   * Also supports toggling back between states during manual UI testing.
   */
  public async simulateGatewayTransition(
    reference: string,
    gatewayStatus: 'APPROVED' | 'DECLINED' | 'PENDING',
    paymentMethodType = 'PSE'
  ): Promise<DonationWithRelations> {
    const current = await this.getDonationByReference(reference);
    const amountInCents = Math.round(Number(current.monto ?? 0) * 100);

    // If currently PENDIENTE and moving to APPROVED/DECLINED, run full production webhook pipeline
    if (
      current.estado_transaccion === EstadoTransaccion.PENDIENTE &&
      (gatewayStatus === 'APPROVED' || gatewayStatus === 'DECLINED')
    ) {
      const syntheticEvent: WompiWebhookEvent = {
        event: 'transaction.updated',
        data: {
          transaction: {
            id: `wompi_sim_${Date.now()}`,
            reference: current.referencia,
            amount_in_cents: amountInCents,
            currency: 'COP',
            payment_method_type: paymentMethodType,
            status: gatewayStatus,
          },
        },
        environment: 'test',
        signature: {
          properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
          checksum: 'simulated',
        },
        timestamp: Math.floor(Date.now() / 1000),
      };

      await this.processWompiWebhook(syntheticEvent);
      return this.getDonationByReference(reference);
    }

    // If user toggles the test switch between states after initial transition
    let targetStatus: EstadoTransaccion = EstadoTransaccion.PENDIENTE;
    if (gatewayStatus === 'APPROVED') targetStatus = EstadoTransaccion.APROBADA;
    if (gatewayStatus === 'DECLINED') targetStatus = EstadoTransaccion.RECHAZADA;

    await this.db.$transaction(
      async (tx) => {
        await tx.donation.update({
          where: { id: current.id },
          data: {
            estado_transaccion: targetStatus,
            medio_pago: paymentMethodType || current.medio_pago,
            id_transaccion_pasarela:
              targetStatus === EstadoTransaccion.PENDIENTE
                ? null
                : current.id_transaccion_pasarela ?? `wompi_sim_${Date.now()}`,
          },
        });

        // Ensure certificates exist if switched to APROBADA from RECHAZADA
        if (targetStatus === EstadoTransaccion.APROBADA) {
          const existingCerts = await tx.donationCertificate.findMany({
            where: { donacion_id: current.id },
          });

          const hasReceipt = existingCerts.some(
            (c) => c.tipo_certificado === TipoCertificado.COMPROBANTE_PAGO
          );
          if (!hasReceipt) {
            const certNumber = `CERT-${Date.now()}-${current.referencia.slice(-6).toUpperCase()}`;
            await tx.donationCertificate.create({
              data: {
                donacion_id: current.id,
                donante_id: current.donante_id,
                tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
                numero_consecutivo: certNumber,
                url_archivo: null,
                firmado_por_contador: false,
                fecha_emision: new Date(),
              },
            });
          }

          const hasTaxCert = existingCerts.some(
            (c) => c.tipo_certificado === TipoCertificado.CERTIFICADO_TRIBUTARIO
          );
          if (current.requiere_certificado && !hasTaxCert) {
            const taxCertNumber = `TRIB-${Date.now()}-${current.referencia.slice(-6).toUpperCase()}`;
            await tx.donationCertificate.create({
              data: {
                donacion_id: current.id,
                donante_id: current.donante_id,
                tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
                numero_consecutivo: taxCertNumber,
                url_archivo: null,
                firmado_por_contador: false,
                fecha_emision: new Date(),
              },
            });
          }
        }
      },
      { maxWait: 10000, timeout: 20000 }
    );

    return this.getDonationByReference(reference);
  }

  /**
   * Updates an existing donation record (amount, description, transaction status, delivery status, certificate flag).
   * If status transitions to APROBADA or ENTREGADA, ensures certificates exist when requested.
   */
  public async updateDonation(
    id: string,
    dto: {
      monto?: number | null | undefined;
      descripcion_especie?: string | null | undefined;
      estado_transaccion?: EstadoTransaccion | undefined;
      estado_entrega?: EstadoEntrega | null | undefined;
      requiere_certificado?: boolean | undefined;
      medio_pago?: string | null | undefined;
    }
  ): Promise<DonationWithRelations> {
    const existing = await this.getDonationById(id);

    const data: Prisma.DonationUpdateInput = {};
    if (dto.monto !== undefined) data.monto = dto.monto;
    if (dto.descripcion_especie !== undefined) data.descripcion_especie = dto.descripcion_especie;
    if (dto.estado_transaccion !== undefined) data.estado_transaccion = dto.estado_transaccion;
    if (dto.estado_entrega !== undefined) data.estado_entrega = dto.estado_entrega;
    if (dto.requiere_certificado !== undefined) data.requiere_certificado = dto.requiere_certificado;
    if (dto.medio_pago !== undefined) data.medio_pago = dto.medio_pago;

    const updated = await this.db.donation.update({
      where: { id },
      data,
      include: {
        donante: true,
        iniciativa: true,
        suscripcion: true,
        certificates: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    const isApprovedOrDelivered =
      updated.estado_transaccion === EstadoTransaccion.APROBADA ||
      updated.estado_transaccion === EstadoTransaccion.ENTREGADA;

    if (isApprovedOrDelivered) {
      const existingCerts = updated.certificates ?? [];
      const hasReceipt = existingCerts.some(
        (c) => c.tipo_certificado === TipoCertificado.COMPROBANTE_PAGO
      );
      if (!hasReceipt && updated.tipo !== TipoDonacion.EN_ESPECIE) {
        const certNumber = `CERT-${Date.now()}-${updated.referencia.slice(-6).toUpperCase()}`;
        await this.db.donationCertificate.create({
          data: {
            donacion_id: updated.id,
            donante_id: updated.donante_id,
            tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
            numero_consecutivo: certNumber,
            url_archivo: null,
            firmado_por_contador: false,
            fecha_emision: new Date(),
          },
        });
      }

      const hasTaxCert = existingCerts.some(
        (c) => c.tipo_certificado === TipoCertificado.CERTIFICADO_TRIBUTARIO
      );
      if (updated.requiere_certificado && !hasTaxCert) {
        const taxCertNumber = `TRIB-${Date.now()}-${updated.referencia.slice(-6).toUpperCase()}`;
        await this.db.donationCertificate.create({
          data: {
            donacion_id: updated.id,
            donante_id: updated.donante_id,
            tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
            numero_consecutivo: taxCertNumber,
            url_archivo: null,
            firmado_por_contador: false,
            fecha_emision: new Date(),
          },
        });
      }
    }

    return this.getDonationById(existing.id);
  }

  /**
   * Deletes a donation record by ID along with its dependent certificates and messages.
   */
  
  /**
   * Dispara notificaciones asíncronas de agradecimiento y comprobante al donante
   */
  public async dispatchDonationApprovedNotifications(
    donation: DonationWithRelations,
    certificate?: DonationCertificate | null
  ): Promise<void> {
    try {
      const donor = donation.donante || donation.donor;
      if (!donor || !donor.correo) return;

      const receiptNumber = certificate?.numero_consecutivo || `REC-${donation.referencia.slice(-8)}`;
      const donorName = donor.nombre_razon_social || 'Donante';
      const amountNum = Number(donation.monto ?? 0);

      // 1. Registrar en la bitácora ContributorMessage de la BD
      let messageRecord = null;
      try {
        messageRecord = await this.db.contributorMessage.create({
          data: {
            donante_id: donor.id,
            donacion_id: donation.id,
            tipo_canal: 'EMAIL',
            asunto: `Agradecimiento y comprobante de donación (${donation.referencia})`,
            cuerpo: `Aporte de ${amountNum.toLocaleString('es-CO')} para ${donation.iniciativa?.titulo || 'Fundación ASISCO UP'}. Comprobante: ${receiptNumber}.`,
            estado_envio: 'PENDIENTE',
          },
        });
      } catch {
        // Continuar si ya existe o falla registro
      }

      // 2. Invocar microservicio ms-notifications: Agradecimiento
      await notificationClient.sendDonationThankYou({
        to: donor.correo,
        donorName,
        amount: amountNum,
        reference: donation.referencia,
        initiativeTitle: donation.iniciativa?.titulo || undefined,
        messageId: messageRecord?.id,
      });

      // 3. Enviar comprobante de pago
      await notificationClient.sendPaymentReceipt({
        to: donor.correo,
        donorName,
        receiptNumber,
        amount: amountNum,
        paymentMethod: donation.medio_pago || 'Wompi',
        messageId: messageRecord?.id,
      });
    } catch (notifErr) {
      console.warn('[DonationService] Error en despacho de notificaciones a donante:', notifErr);
    }
  }

  public async deleteDonation(id: string): Promise<Donation> {
    await this.getDonationById(id);

    await this.db.donationCertificate.deleteMany({
      where: { donacion_id: id },
    });

    await this.db.contributorMessage.deleteMany({
      where: { donacion_id: id },
    });

    return this.db.donation.delete({
      where: { id },
    });
  }
}

export const donationService = new DonationService();
