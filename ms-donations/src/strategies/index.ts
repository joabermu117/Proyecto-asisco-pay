// src/strategies/index.ts

export type {
  DonationStrategy,
  DonationCreationResult,
  WompiCheckoutPayload,
  DonationConfirmation,
  PrismaClientOrTx,
  PrismaTransactionClient,
} from './donation.strategy.js';

export { MonetaryDonationStrategy } from './monetary.strategy.js';
export { InKindDonationStrategy } from './in-kind.strategy.js';
export { SponsorshipDonationStrategy } from './sponsorship.strategy.js';
export { DonationStrategyFactory, donationStrategyFactory } from './donation-strategy.factory.js';
