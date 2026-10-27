// src/strategies/sponsorship.strategy.ts
import type { Donation, Donor, Sponsorship } from '../generated/prisma/client.js';
import { TipoDonacion, EstadoTransaccion, EstadoSuscripcion, EstadoIniciativa } from '../generated/prisma/enums.js';
import { prisma as defaultPrisma, type PrismaClient } from '../config/prisma.js';
import type { CreateDonationDTO } from '../dtos/donation.dto.js';
import type {
  DonationStrategy,
  DonationCreationResult,
  PrismaClientOrTx,
  WompiCheckoutPayload,
} from './donation.strategy.js';
import { wompiService as defaultWompiService, type IWompiService } from '../services/wompi.service.js';
import { ValidationError } from '../utils/errors.js';

export class SponsorshipDonationStrategy implements DonationStrategy {
  public readonly supportedType = TipoDonacion.RECURRENTE_PADRINO;

  constructor(
    private readonly wompi: IWompiService = defaultWompiService,
    private readonly defaultDb: PrismaClientOrTx = defaultPrisma
  ) {}

  public async execute(
    dto: CreateDonationDTO,
    donor: Donor,
    tx?: PrismaClientOrTx
  ): Promise<DonationCreationResult> {
    // 1. Guard: Validate monthly quota
    const cuota = dto.monto ?? (dto as { cuota_mensual?: number }).cuota_mensual;
    if (typeof cuota !== 'number' || isNaN(cuota) || cuota <= 0) {
      throw new ValidationError('Sponsorship requires a valid positive monthly quota (cuota_mensual > 0)', [
        { field: 'monto', message: 'Monthly quota is required and must be greater than 0' },
      ]);
    }

    // 2. Guard: Validate billing day (1 - 31)
    const diaCobro = dto.dia_cobro ?? 1;
    if (typeof diaCobro !== 'number' || !Number.isInteger(diaCobro) || diaCobro < 1 || diaCobro > 31) {
      throw new ValidationError('Sponsorship billing day must be an integer between 1 and 31', [
        { field: 'dia_cobro', message: 'Billing day must be between 1 and 31' },
      ]);
    }

    // 3. Generate unique reference with 'PAD' prefix
    const reference = this.wompi.generateReference('PAD');

    // 4. Token or initial checkout payload
    const tokenMetodoPago = dto.token_metodo_pago ?? null;
    let checkout: WompiCheckoutPayload | undefined;
    if (!tokenMetodoPago) {
      checkout = this.wompi.buildCheckoutPayload(reference, cuota);
    }

    // 5. Atomic database execution block
    const executeInTx = async (activeTx: PrismaClientOrTx): Promise<{ donation: Donation; sponsorship: Sponsorship }> => {
      // Ensure initiative exists if initiative_id is passed
      let initiativeId = dto.iniciativa_id ?? null;
      if (initiativeId) {
        try {
          const init = await activeTx.fundraisingInitiative.findUnique({
            where: { id: initiativeId },
          });
          if (!init) {
            await activeTx.fundraisingInitiative.create({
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
          // Proceed
        }
      }

      // 5a. Create Sponsorship entity
      const sponsorship = await activeTx.sponsorship.create({
        data: {
          donante_id: donor.id,
          usuario_id: dto.donor.usuario_id ?? dto.usuario_id ?? donor.usuario_id ?? null,
          cuota_mensual: cuota,
          dia_cobro: diaCobro,
          estado: EstadoSuscripcion.ACTIVA,
          token_metodo_pago: tokenMetodoPago,
          fecha_inicio: new Date(),
        },
      });

      // 5b. Create initial recurring Donation linked to Sponsorship
      const donation = await activeTx.donation.create({
        data: {
          donante_id: donor.id,
          usuario_id: dto.donor.usuario_id ?? dto.usuario_id ?? donor.usuario_id ?? null,
          iniciativa_id: initiativeId,
          suscripcion_id: sponsorship.id,
          monto: cuota,
          tipo: TipoDonacion.RECURRENTE_PADRINO,
          medio_pago: tokenMetodoPago ? 'WOMPI_TOKEN' : 'WOMPI',
          referencia: reference,
          id_transaccion_pasarela: null,
          estado_transaccion: EstadoTransaccion.PENDIENTE,
          descripcion_especie: null,
          estado_entrega: null,
          requiere_certificado: dto.requiere_certificado ?? false,
          fecha_autorizacion_datos: dto.habeas_data ? new Date() : null,
        },
      });

      return { donation, sponsorship };
    };

    let donation: Donation;
    let sponsorship: Sponsorship;

    if (tx && !('$transaction' in tx)) {
      const result = await executeInTx(tx);
      donation = result.donation;
      sponsorship = result.sponsorship;
    } else {
      const rootDb = (tx ?? this.defaultDb) as PrismaClient;
      const result = await rootDb.$transaction(async (innerTx) => {
        return executeInTx(innerTx);
      });
      donation = result.donation;
      sponsorship = result.sponsorship;
    }

    // 6. Build response envelope
    const result: DonationCreationResult = {
      donation,
      donor,
      sponsorship,
    };

    if (checkout) {
      result.checkout = checkout;
      result.checkoutPayload = checkout;
    }

    return result;
  }

  public async process(
    dto: CreateDonationDTO,
    donor: Donor,
    tx?: PrismaClientOrTx
  ): Promise<DonationCreationResult> {
    return this.execute(dto, donor, tx);
  }
}
