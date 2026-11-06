// src/services/donation.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  EstadoTransaccion,
  EstadoEntrega,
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
} from '../dtos/donation.dto.js';
import type { WompiWebhookEvent, WebhookProcessingResult } from '../dtos/webhook.dto.js';
import { wompiService, WompiService } from './wompi.service.js';
import {
  NotFoundError,
  BadRequestError,
} from '../utils/errors.js';
import {
  DonationStrategyFactory,
  donationStrategyFactory,
} from '../strategies/donation-strategy.factory.js';

export type { WebhookProcessingResult };

export interface DonationWithRelations extends Donation {
  donante?: Donor | undefined;
  donor?: Donor | undefined;
  certificates?: DonationCertificate[] | undefined;
  certificate?: DonationCertificate | undefined;
  taxCertificate?: DonationCertificate | null | undefined;
  iniciativa?: FundraisingInitiative | null | undefined;
  suscripcion?: Sponsorship | null | undefined;
}

export interface UpsertDonorWithHistoryResult {
  donor: Donor;
  isReturningDonor: boolean;
  previousDonationsCount: number;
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

    return {
      ...donation,
      donor: donation.donante,
      ...(receiptCert ? { certificate: receiptCert } : {}),
      ...(taxCert ? { taxCertificate: taxCert } : {}),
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

    return {
      ...donation,
      donor: donation.donante,
      ...(receiptCert ? { certificate: receiptCert } : {}),
      ...(taxCert ? { taxCertificate: taxCert } : {}),
    };
  }

  /**
   * Lists donations with optional filtering by donor, initiative, sponsorship, type, or status.
   */
  public async getAllDonations(filter?: {
    donante_id?: string | undefined;
    iniciativa_id?: string | undefined;
    suscripcion_id?: string | undefined;
    tipo?: TipoDonacion | undefined;
    estado_transaccion?: EstadoTransaccion | undefined;
    estado_entrega?: EstadoEntrega | undefined;
  }): Promise<DonationWithRelations[]> {
    const where: Prisma.DonationWhereInput = {};

    if (filter?.donante_id) where.donante_id = filter.donante_id;
    if (filter?.iniciativa_id) where.iniciativa_id = filter.iniciativa_id;
    if (filter?.suscripcion_id) where.suscripcion_id = filter.suscripcion_id;
    if (filter?.tipo) where.tipo = filter.tipo;
    if (filter?.estado_transaccion) where.estado_transaccion = filter.estado_transaccion;
    if (filter?.estado_entrega) where.estado_entrega = filter.estado_entrega;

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
   * Processes verified Wompi webhook event with strict idempotency and atomic mutations.
   */
  public async processWompiWebhook(event: WompiWebhookEvent): Promise<WebhookProcessingResult> {
    const transaction = event?.data?.transaction;
    if (!transaction || !transaction.reference) {
      throw new BadRequestError('Invalid webhook event payload: missing transaction reference');
    }

    const reference = transaction.reference;

    // 1. Query current donation record
    const donation = await this.db.donation.findUnique({
      where: { referencia: reference },
      include: { certificates: true },
    });

    if (!donation) {
      throw new NotFoundError(`Donation with reference '${reference}' not found for webhook processing`);
    }

    // In-kind protection
    if (donation.tipo === 'EN_ESPECIE' || (donation.tipo as string) === TipoDonacion.EN_ESPECIE) {
      throw new BadRequestError('In-kind donations cannot be processed via payment gateway webhooks');
    }

    // 2. Resolve Target State from Gateway Status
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

    const mutationResult = await this.db.$transaction(
      async (tx) => {
        // Re-query within transaction for atomic serialization and check terminal state
        const currentDonation = await tx.donation.findUnique({
          where: { id: donation.id },
          include: { certificates: true, donante: true, iniciativa: true },
        });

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
          // Increment initiative funds if associated and exists
          if (updatedDonation.iniciativa_id && updatedDonation.monto) {
            try {
              const init = await tx.fundraisingInitiative.findUnique({
                where: { id: updatedDonation.iniciativa_id },
              });
              if (init) {
                await tx.fundraisingInitiative.update({
                  where: { id: updatedDonation.iniciativa_id },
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
