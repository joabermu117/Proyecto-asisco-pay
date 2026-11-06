/**
 * E2E Test Suite Configuration
 */
import 'dotenv/config';

export interface TestSuiteConfig {
  baseUrl: string;
  wompiIntegritySecret: string;
  wompiEventsSecret: string;
  wompiPublicKey: string;
  requestTimeoutMs: number;
  dryRun: boolean;
  targetTier: number | null;
  suiteFilter?: 'all' | 'auth' | 'core';
  verbose: boolean;
}

export function parseCliArgs(): {
  dryRun: boolean;
  targetTier: number | null;
  baseUrl?: string;
  suiteFilter?: 'all' | 'auth' | 'core';
  verbose: boolean;
} {
  const args = process.argv.slice(2);
  let dryRun = process.env['DRY_RUN'] === 'true' || process.env['E2E_OFFLINE'] === 'true';
  let targetTier: number | null = null;
  let baseUrl: string | undefined = undefined;
  let suiteFilter: 'all' | 'auth' | 'core' | undefined = undefined;
  let verbose = false;

  for (const arg of args) {
    if (arg === '--dry-run' || arg === '-d' || arg === '--mock') {
      dryRun = true;
    } else if (arg === '--auth' || arg === '--suite=auth') {
      suiteFilter = 'auth';
    } else if (arg === '--suite=core') {
      suiteFilter = 'core';
    } else if (arg.startsWith('--tier=')) {
      const parsed = parseInt(arg.split('=')[1] ?? '', 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 4) {
        targetTier = parsed;
      }
    } else if (arg.startsWith('--url=')) {
      baseUrl = arg.split('=')[1];
    } else if (arg === '--verbose' || arg === '-v') {
      verbose = true;
    }
  }

  return {
    dryRun,
    targetTier,
    ...(suiteFilter ? { suiteFilter } : {}),
    ...(baseUrl ? { baseUrl } : {}),
    verbose,
  };
}

export function loadConfig(): TestSuiteConfig {
  const cliArgs = parseCliArgs();

  const baseUrl =
    cliArgs.baseUrl ||
    process.env['API_BASE_URL'] ||
    `http://localhost:${process.env['PORT'] || '3000'}`;

  const wompiIntegritySecret =
    process.env['WOMPI_INTEGRITY_SECRET'] || 'test_integrity_secret_xyz123';

  const wompiEventsSecret =
    process.env['WOMPI_EVENTS_SECRET'] || 'test_events_secret_abc456';

  const wompiPublicKey =
    process.env['WOMPI_PUBLIC_KEY'] || 'pub_test_QWERTY12345';

  const requestTimeoutMs = parseInt(process.env['TEST_TIMEOUT_MS'] || '10000', 10);

  return {
    baseUrl: baseUrl.replace(/\/+$/, ''),
    wompiIntegritySecret,
    wompiEventsSecret,
    wompiPublicKey,
    requestTimeoutMs,
    dryRun: cliArgs.dryRun,
    targetTier: cliArgs.targetTier,
    ...(cliArgs.suiteFilter ? { suiteFilter: cliArgs.suiteFilter } : {}),
    verbose: cliArgs.verbose,
  };
}
