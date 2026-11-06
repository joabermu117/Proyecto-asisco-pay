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
  verbose: boolean;
}

export function parseCliArgs(): {
  dryRun: boolean;
  targetTier: number | null;
  baseUrl?: string;
  verbose: boolean;
} {
  const args = process.argv.slice(2);
  let dryRun = false;
  let targetTier: number | null = null;
  let baseUrl: string | undefined = undefined;
  let verbose = false;

  for (const arg of args) {
    if (arg === '--dry-run' || arg === '-d') {
      dryRun = true;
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
    verbose: cliArgs.verbose,
  };
}
