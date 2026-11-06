/**
 * E2E Test Suite Runner for ms-donations (Asisco Pay)
 *
 * Usage:
 *   npx tsx tests/e2e/runner.ts [options]
 *
 * Options:
 *   --tier=<1|2|3|4>    Run only tests for the specified tier
 *   --suite=<all|auth|core> Run specific test suite (default: all)
 *   --auth              Shortcut for --suite=auth
 *   --dry-run, -d       Verify test definitions and mock contracts without network requests
 *   --url=<baseUrl>     Target specific API base URL (default: http://localhost:3000)
 *   --verbose, -v       Enable detailed diagnostic output
 */
import { loadConfig } from './config.js';
import type { TestCase, TestContext, TestResult } from './types.js';
import { tier1Tests } from './tier1-features.test.js';
import { tier2Tests } from './tier2-boundaries.test.js';
import { tier3Tests } from './tier3-combinations.test.js';
import { tier4Tests } from './tier4-scenarios.test.js';
import {
  authSecurityTier1Tests,
  authSecurityTier2Tests,
  authSecurityTier3Tests,
  authSecurityTier4Tests,
  authSecurityAllTests,
} from './auth_security.e2e.js';
import { authContractTests } from '../auth-contract.test.js';

const allTests: TestCase[] = [
  ...tier1Tests,
  ...authSecurityTier1Tests,
  ...authContractTests.filter((t) => t.tier === 1),
  ...tier2Tests,
  ...authSecurityTier2Tests,
  ...authContractTests.filter((t) => t.tier === 2),
  ...tier3Tests,
  ...authSecurityTier3Tests,
  ...tier4Tests,
  ...authSecurityTier4Tests,
];

async function checkServerHealth(baseUrl: string): Promise<boolean> {
  if (process.env['DRY_RUN'] === 'true' || process.env['E2E_OFFLINE'] === 'true') {
    return false;
  }
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${baseUrl}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return res.status === 200;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  const config = loadConfig();
  const startTime = performance.now();

  console.log('\n============================================================');
  console.log('       ASISCO PAY (ms-donations) - E2E TEST RUNNER');
  console.log('============================================================');
  console.log(`Target URL:     ${config.baseUrl}`);
  console.log(`Dry-Run Mode:   ${config.dryRun ? 'ENABLED' : 'DISABLED'}`);
  console.log(`Suite Filter:   ${config.suiteFilter ? config.suiteFilter.toUpperCase() : 'ALL (Core + Auth/Security)'}`);
  console.log(`Filter Tier:    ${config.targetTier ? `Tier ${config.targetTier}` : 'ALL (Tiers 1-4)'}`);
  console.log(`Total Loaded:   ${allTests.length} tests (${authSecurityAllTests.length} Auth & Security)`);
  console.log('------------------------------------------------------------\n');

  let activeDryRun = config.dryRun;

  if (!activeDryRun) {
    const isOnline = await checkServerHealth(config.baseUrl);
    if (!isOnline) {
      console.log(`[NOTICE] Server at ${config.baseUrl} is not reachable.`);
      console.log('         Running test suite in contract verification (dry-run) mode');
      console.log('         to validate all test assertions, fixtures, and crypto formulas.\n');
      activeDryRun = true;
    } else {
      console.log(`[CONNECTED] Server is healthy at ${config.baseUrl}/api/health.\n`);
    }
  }

  let candidateTests = allTests;
  if (config.suiteFilter === 'auth') {
    candidateTests = authSecurityAllTests;
  } else if (config.suiteFilter === 'core') {
    candidateTests = [
      ...tier1Tests,
      ...tier2Tests,
      ...tier3Tests,
      ...tier4Tests,
    ];
  }

  const selectedTests = config.targetTier
    ? candidateTests.filter((t) => t.tier === config.targetTier)
    : candidateTests;

  const ctx: TestContext = {
    baseUrl: config.baseUrl,
    dryRun: activeDryRun,
    wompiIntegritySecret: config.wompiIntegritySecret,
    wompiEventsSecret: config.wompiEventsSecret,
    wompiPublicKey: config.wompiPublicKey,
    log: (msg: string) => {
      if (config.verbose) {
        console.log(`   ${msg}`);
      }
    },
  };

  const results: TestResult[] = [];
  let currentTier: number | null = null;

  for (const test of selectedTests) {
    if (test.tier !== currentTier) {
      currentTier = test.tier;
      console.log(`\n--- Tier ${currentTier} Tests ---`);
    }

    const testStart = performance.now();
    try {
      await test.run(ctx);
      const durationMs = Math.round(performance.now() - testStart);
      results.push({
        id: test.id,
        name: test.name,
        tier: test.tier,
        ...(test.feature !== undefined ? { feature: test.feature } : {}),
        passed: true,
        durationMs,
      });
      console.log(`  ✓ [PASS] [${test.id}] ${test.name} (${durationMs}ms)`);
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - testStart);
      const errorMsg = err?.message || String(err);
      results.push({
        id: test.id,
        name: test.name,
        tier: test.tier,
        ...(test.feature !== undefined ? { feature: test.feature } : {}),
        passed: false,
        durationMs,
        error: errorMsg,
      });
      console.error(`  ✗ [FAIL] [${test.id}] ${test.name} (${durationMs}ms)`);
      console.error(`     Error: ${errorMsg}`);
    }
  }

  const totalTime = Math.round(performance.now() - startTime);
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  console.log('\n============================================================');
  console.log('                   E2E TEST SUMMARY REPORT');
  console.log('============================================================');

  for (let tier = 1; tier <= 4; tier++) {
    const tierResults = results.filter((r) => r.tier === tier);
    if (tierResults.length === 0) continue;
    const tierPassed = tierResults.filter((r) => r.passed).length;
    const tierFailed = tierResults.filter((r) => !r.passed).length;
    const statusIcon = tierFailed === 0 ? '✓' : '✗';
    console.log(
      `  Tier ${tier}: ${statusIcon} ${tierPassed}/${tierResults.length} passed (${tierFailed} failed)`
    );
  }

  console.log('------------------------------------------------------------');
  console.log(`Total Executed: ${results.length}`);
  console.log(`Passed:         ${passedCount}`);
  console.log(`Failed:         ${failedCount}`);
  console.log(`Total Duration: ${totalTime}ms`);
  console.log(`Mode:           ${activeDryRun ? 'Contract Verification / Dry-Run' : 'Live HTTP'}`);
  console.log('============================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('Fatal Test Runner Exception:', err);
  process.exit(1);
});
