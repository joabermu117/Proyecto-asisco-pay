// src/strategies/donation.strategy.ts
import type {
  Prisma,
  PrismaClient,
  Donation,
  Donor,
  Sponsorship,
  DonationCertificate,
} from '../generated/prisma/client.js';
import type { TipoDonacion } from '../generated/prisma/enums.js';
import type { CreateDonationDTO, WompiCheckoutPayload } from '../dtos/donation.dto.js';

export type PrismaTransactionClient = Prisma.TransactionClient;
export type PrismaClientOrTx = PrismaClient | Prisma.TransactionClient;

export type { WompiCheckoutPayload };

/**
 * Human-readable confirmation receipt for non-monetary or logistics contributions.
 */
export interface DonationConfirmation {
  message?: string | undefined;
  mensaje?: string | undefined;
  instructions?: string | undefined;
  instrucciones_entrega?: string | undefined;
}

/**
 * Unified return envelope from any donation strategy execution.
 */
export interface DonationCreationResult {
  donation: Donation;
  donor: Donor;
  isReturningDonor?: boolean | undefined;
  previousDonationsCount?: number | undefined;
  certificate?: DonationCertificate | null | undefined;
  taxCertificate?: DonationCertificate | null | undefined;
  certificates?: DonationCertificate[] | undefined;
  checkout?: WompiCheckoutPayload | undefined;
  checkoutPayload?: WompiCheckoutPayload | undefined;
  sponsorship?: Sponsorship | undefined;
  confirmation?: DonationConfirmation | undefined;
}

/**
 * Pluggable donation processing strategy contract.
 */
export interface DonationStrategy {
  /**
   * The donation type enum value this strategy is registered to process.
   */
  readonly supportedType: TipoDonacion;

  /**
   * Primary execution method implementing the strategy business rules.
   * @param dto Validated donation request payload
   * @param donor Persisted/upserted Donor entity
   * @param tx Optional active Prisma transaction client (falls back to singleton)
   */
  execute(
    dto: CreateDonationDTO,
    donor: Donor,
    tx?: PrismaClientOrTx
  ): Promise<DonationCreationResult>;

  /**
   * Semantic alias for `execute`, satisfying PROJECT.md `process(...)` contract.
   */
  process(
    dto: CreateDonationDTO,
    donor: Donor,
    tx?: PrismaClientOrTx
  ): Promise<DonationCreationResult>;
}
