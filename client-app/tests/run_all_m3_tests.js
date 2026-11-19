// client-app/tests/run_all_m3_tests.js
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

console.log('===============================================================');
console.log('  CHALLENGER M3: COMPREHENSIVE EMPIRICAL VERIFICATION SUITE');
console.log('===============================================================\n');

const testSuites = [
  {
    name: 'Suite 1: adminApi.js Interface & Conformance',
    command: process.execPath,
    args: [path.join(__dirname, 'test_admin_api.js')],
  },
  {
    name: 'Suite 2: usePaginatedResource Hook Conformance & Lifecycle',
    command: process.execPath,
    args: [path.join(__dirname, 'test_use_paginated_resource.js')],
  },
  {
    name: 'Suite 3: Pagination.jsx Accessibility & UI Conformance',
    command: process.execPath,
    args: [path.join(__dirname, 'dist_test_pagination.mjs')],
  },
];

let allPassed = true;
const summary = [];

for (const suite of testSuites) {
  console.log(`>>> Running ${suite.name}...`);
  const start = Date.now();
  const result = spawnSync(suite.command, suite.args, {
    cwd: rootDir,
    encoding: 'utf-8',
    stdio: 'pipe',
  });
  const duration = Date.now() - start;

  if (result.stdout) {
    console.log(result.stdout.trim());
  }

  if (result.status === 0) {
    console.log(`[PASS] ${suite.name} (${duration}ms)\n`);
    summary.push({ name: suite.name, status: 'PASS', duration });
  } else {
    console.error(`[FAIL] ${suite.name} (${duration}ms)`);
    if (result.stderr) console.error(result.stderr);
    allPassed = false;
    summary.push({ name: suite.name, status: 'FAIL', duration, error: result.stderr });
  }
}

console.log('===============================================================');
console.log('                   VERIFICATION SUMMARY                        ');
console.log('===============================================================');
summary.forEach((s) => {
  console.log(`  [${s.status}] ${s.name} (${s.duration}ms)`);
});
console.log('===============================================================');

if (!allPassed) {
  console.error('\nOVERALL RESULT: FAILED - Changes requested.');
  process.exit(1);
} else {
  console.log('\nOVERALL RESULT: PASSED - All criteria verified.');
  process.exit(0);
}
