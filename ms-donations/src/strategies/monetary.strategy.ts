// src/strategies/monetary.strategy.ts
import type { Donation, Donor } from '../generated/prisma/client.js';
import { TipoDonacion, EstadoTransaccion, EstadoIniciativa } from '../generated/prisma/enums.js';
import { prisma as defaultPrisma } from '../config/prisma.js';
import type { CreateDonationDTO } from '../dtos/donation.dto.js';
import type {
  DonationStrategy,
  DonationCreationResult,
  PrismaClientOrTx,
  WompiCheckoutPayload,
} from './donation.strategy.js';
import { wompiService as defaultWompiService, type IWompiService } from '../services/wompi.service.js';
import { ValidationError } from '../utils/errors.js';

export class MonetaryDonationStrategy implements DonationStrategy {
  public readonly supportedType = TipoDonacion.MONETARIA;

  constructor(
    private readonly wompi: IWompiService = defaultWompiService,
    private readonly defaultDb: PrismaClientOrTx = defaultPrisma
  ) {}

  public async execute(
    dto: CreateDonationDTO,
    donor: Donor,
    tx?: PrismaClientOrTx
  ): Promise<DonationCreationResult> {
    // 1. Guard: Validate monetary amount
    if (
      dto.monto === undefined ||
      dto.monto === null ||
      typeof dto.monto !== 'number' ||
      isNaN(dto.monto) ||
      dto.monto <= 0
    ) {
      throw new ValidationError('Monetary donations require a valid positive amount (monto > 0)', [
        { field: 'monto', message: 'Amount is required and must be greater than 0' },
      ]);
    }

    // 2. Generate unique Wompi reference (e.g. ASISCO-MON-1730000000000-ABCDEF)
    const reference = this.wompi.generateReference('MON');

    // 3. Compute Wompi checkout payload & SHA256 integrity signature
    const checkout: WompiCheckoutPayload = this.wompi.buildCheckoutPayload(reference, dto.monto);

    // 4. Resolve DB client (active transaction or singleton)
    const db = tx ?? this.defaultDb;

    // 5. Ensure initiative exists if initiative_id is passed, or link to currently active initiative
    let initiativeId = dto.iniciativa_id ?? null;
    if (initiativeId) {
      try {
        const init = await db.fundraisingInitiative.findUnique({
          where: { id: initiativeId },
        });
        if (!init) {
          await db.fundraisingInitiative.create({
            data: {
              id: initiativeId,
              titulo: `Iniciativa ${initiativeId}`,
              objetivo: 'Recaudo de fondos para iniciativas sociales',
              meta_monto: 10000000,
              monto_recaudado: 0,
              fecha_inicio: new Date(),
              estado: EstadoIniciativa.ACTIVA,
            },
          });
        }
      } catch {
        // If query fails, proceed; database will enforce relational integrity
      }
    } else {
      try {
        const activeInit = await db.fundraisingInitiative.findFirst({
          where: { estado: EstadoIniciativa.ACTIVA },
          orderBy: { createdAt: 'desc' },
        });
        if (activeInit) {
          initiativeId = activeInit.id;
        }
      } catch {
        // Proceed without initiative if lookup fails
      }
    }

    // 6. Persist Donation in PENDIENTE state awaiting Wompi gateway confirmation
    const donation = await db.donation.create({
      data: {
        donante_id: donor.id,
        usuario_id: dto.donor.usuario_id ?? dto.usuario_id ?? donor.usuario_id ?? null,
        iniciativa_id: initiativeId,
        suscripcion_id: null,
        monto: dto.monto,
        tipo: TipoDonacion.MONETARIA,
        medio_pago: dto.medio_pago ?? 'WOMPI',
        referencia: reference,
        id_transaccion_pasarela: null,
        estado_transaccion: EstadoTransaccion.PENDIENTE,
        descripcion_especie: null,
        estado_entrega: null,
        requiere_certificado: dto.requiere_certificado ?? false,
        fecha_autorizacion_datos: dto.habeas_data ? new Date() : null,
      },
    });

    // 7. Return standard envelope with Wompi checkout signature payload
    return {
      donation,
      donor,
      checkout,
      checkoutPayload: checkout,
    };
  }

  public async process(
    dto: CreateDonationDTO,
    donor: Donor,
    tx?: PrismaClientOrTx
  ): Promise<DonationCreationResult> {
    return this.execute(dto, donor, tx);
  }
}
