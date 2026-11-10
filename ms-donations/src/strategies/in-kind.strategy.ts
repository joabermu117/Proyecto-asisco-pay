// src/strategies/in-kind.strategy.ts
import type { Donation, Donor } from '../generated/prisma/client.js';
import { TipoDonacion, EstadoTransaccion, EstadoEntrega, EstadoIniciativa } from '../generated/prisma/enums.js';
import { prisma as defaultPrisma } from '../config/prisma.js';
import type { CreateDonationDTO } from '../dtos/donation.dto.js';
import type {
  DonationStrategy,
  DonationCreationResult,
  PrismaClientOrTx,
} from './donation.strategy.js';
import { wompiService as defaultWompiService, type IWompiService } from '../services/wompi.service.js';
import { ValidationError } from '../utils/errors.js';

export class InKindDonationStrategy implements DonationStrategy {
  public readonly supportedType = TipoDonacion.EN_ESPECIE;

  constructor(
    private readonly wompi: IWompiService = defaultWompiService,
    private readonly defaultDb: PrismaClientOrTx = defaultPrisma
  ) {}

  public async execute(
    dto: CreateDonationDTO,
    donor: Donor,
    tx?: PrismaClientOrTx
  ): Promise<DonationCreationResult> {
    // 1. Guard: Validate qualitative description
    const descripcion = dto.descripcion_especie?.trim();
    if (!descripcion || descripcion.length < 5) {
      throw new ValidationError(
        'In-kind donations require a valid description of items (min 5 characters)',
        [{ field: 'descripcion_especie', message: 'Description is required for in-kind donations (min 5 characters)' }]
      );
    }

    // 2. Generate unique tracking reference with 'ESP' prefix
    const reference = this.wompi.generateReference('ESP');

    // 3. Resolve delivery status
    const estadoEntrega = (dto.estado_entrega as EstadoEntrega) ?? EstadoEntrega.PENDIENTE_RECEPCION;

    // 4. Resolve DB client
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
        // Proceed with standard relation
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

    // 6. Persist Donation record with monto = null and no gateway payload
    const donation = await db.donation.create({
      data: {
        donante_id: donor.id,
        usuario_id: dto.donor.usuario_id ?? dto.usuario_id ?? donor.usuario_id ?? null,
        iniciativa_id: initiativeId,
        suscripcion_id: null,
        monto: null, // Strictly null for in-kind contributions
        tipo: TipoDonacion.EN_ESPECIE,
        medio_pago: 'ESPECIE',
        referencia: reference,
        id_transaccion_pasarela: null,
        estado_transaccion: EstadoTransaccion.PENDIENTE,
        descripcion_especie: descripcion,
        estado_entrega: estadoEntrega,
        requiere_certificado: dto.requiere_certificado ?? false,
        fecha_autorizacion_datos: dto.habeas_data ? new Date() : null,
      },
    });

    // 7. Return envelope with confirmation receipt and no gateway checkout payload
    return {
      donation,
      donor,
      confirmation: {
        message:
          'Donación en especie registrada exitosamente. El equipo de logística de Fundación ASISCO UP coordinará la recepción de los elementos.',
        mensaje:
          'Donación en especie registrada exitosamente. El equipo de logística de Fundación ASISCO UP coordinará la recepción de los elementos.',
        instructions:
          'Por favor conserve su número de referencia para la entrega física y verificación en la sede institucional.',
        instrucciones_entrega:
          'Por favor conserve su número de referencia para la entrega física y verificación en la sede institucional.',
      },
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
