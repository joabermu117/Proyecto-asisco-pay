// src/strategies/donation-strategy.factory.ts
import { TipoDonacion } from '../generated/prisma/enums.js';
import type { DonationStrategy } from './donation.strategy.js';
import { MonetaryDonationStrategy } from './monetary.strategy.js';
import { InKindDonationStrategy } from './in-kind.strategy.js';
import { SponsorshipDonationStrategy } from './sponsorship.strategy.js';
import { ValidationError } from '../utils/errors.js';

export class DonationStrategyFactory {
  private readonly strategies: Map<TipoDonacion, DonationStrategy> = new Map();

  constructor(customStrategies?: DonationStrategy[]) {
    if (customStrategies && customStrategies.length > 0) {
      for (const strategy of customStrategies) {
        this.strategies.set(strategy.supportedType, strategy);
      }
    } else {
      // Default production registrations
      this.register(new MonetaryDonationStrategy());
      this.register(new InKindDonationStrategy());
      this.register(new SponsorshipDonationStrategy());
    }
  }

  /**
   * Registers or overrides a strategy for a specific donation type.
   */
  public register(strategy: DonationStrategy): void {
    this.strategies.set(strategy.supportedType, strategy);
  }

  /**
   * Resolves the matching strategy instance for the given donation type.
   * Throws ValidationError if the type is unknown or unsupported.
   */
  public getStrategy(tipo: TipoDonacion | string): DonationStrategy {
    const strategy = this.strategies.get(tipo as TipoDonacion);
    if (!strategy) {
      throw new ValidationError(`Unsupported donation type: '${tipo}'`, [
        {
          field: 'tipo',
          message: `Supported types are: ${Object.values(TipoDonacion).join(', ')}`,
        },
      ]);
    }
    return strategy;
  }
}

/**
 * Singleton factory instance for standard application use.
 */
export const donationStrategyFactory = new DonationStrategyFactory();
