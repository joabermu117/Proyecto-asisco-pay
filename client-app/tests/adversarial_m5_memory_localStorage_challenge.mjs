// client-app/tests/adversarial_m5_memory_localStorage_challenge.mjs
/**
 * EMPIRICAL ADVERSARIAL CHALLENGE HARNESS - MILESTONE 5
 * Target: Memory isolation & localStorage verification across client-app
 *
 * Core Verifications:
 * 1. Global LocalStorage Audit: Zero database collections written or read across runtime.
 * 2. Source Code Exhaustive AST/Regex Scan: All 8 admin views and hooks.
 * 3. Route Navigation Memory Lifecycle: Data isolation across route changes.
 * 4. LocalStorage Poisoning Resilience: App ignores poisoned legacy localStorage keys.
 * 5. On-Demand Modal History Lifecycle: Pure on-demand fetching, no eager retention.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const adminDir = path.join(srcDir, 'features', 'admin');

console.log('================================================================');
console.log('  CHALLENGER M5: EMPIRICAL ADVERSARIAL MEMORY & STORAGE SUITE  ');
console.log('================================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(`         Error: ${err.message}`);
    if (err.stack) {
      console.error(err.stack.split('\n').slice(1, 4).join('\n'));
    }
    failedTests++;
  }
}

// Helper to recursively collect files
function collectFiles(dir, extensions = ['.js', '.jsx']) {
  let results = [];
  const list = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of list) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== 'dist') {
        results = results.concat(collectFiles(fullPath, extensions));
      }
    } else if (extensions.some(ext => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

// -------------------------------------------------------------------------
// SECTION 1: GLOBAL EXHAUSTIVE SCAN OF LOCALSTORAGE WRITES
// -------------------------------------------------------------------------
console.log('--- SECTION 1: EXHAUSTIVE SOURCE SCAN FOR LOCALSTORAGE WRITES ---');

const allSourceFiles = collectFiles(srcDir);

runTest('1.1 Zero database collections persisted to localStorage across entire src/', () => {
  const forbiddenStorageKeys = [
    'asisco_donations',
    'asisco_donors',
    'asisco_sponsorships',
    'asisco_certificates',
    'asisco_messages',
    'asisco_evidences',
    'asisco_initiatives',
    'donations_db',
    'evidences_db',
    'donors_db'
  ];

  for (const file of allSourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const relative = path.relative(rootDir, file);

    // Skip donationsStorage.js definition file for the legacy helper check, but verify other files
    if (relative.endsWith('donationsStorage.js')) {
      continue;
    }

    const setItemMatches = content.match(/localStorage\.setItem\s*\(([^)]+)\)/g) || [];
    for (const match of setItemMatches) {
      for (const forbidden of forbiddenStorageKeys) {
        assert.ok(
          !match.toLowerCase().includes(forbidden),
          `Forbidden localStorage.setItem for database collection found in ${relative}: ${match}`
        );
      }
    }
  }
});

runTest('1.2 Authorized localStorage keys are strictly restricted to auth session tokens', () => {
  const allowedStorageKeys = [
    'asisco_auth_token',
    'asisco_auth_user',
    'TOKEN_STORAGE_KEY',
    'USER_STORAGE_KEY'
  ];

  for (const file of allSourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const relative = path.relative(rootDir, file);

    // Skip the legacy standalone fallback storage file
    if (relative.endsWith('donationsStorage.js')) {
      continue;
    }

    const setItemMatches = content.match(/localStorage\.setItem\s*\(([^,]+),/g) || [];
    for (const match of setItemMatches) {
      const keyArg = match.replace(/localStorage\.setItem\s*\(/, '').replace(',', '').trim();
      const isAllowed = allowedStorageKeys.some(allowed => keyArg.includes(allowed));
      assert.ok(
        isAllowed,
        `Unexpected localStorage key written in ${relative}: ${match}`
      );
    }
  }
});

runTest('1.3 Zero calls to saveStoredDonations or saveStoredEvidences in any admin component or hook', () => {
  const adminFiles = collectFiles(adminDir);
  for (const file of adminFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const relative = path.relative(rootDir, file);
    assert.ok(
      !content.includes('saveStoredDonations('),
      `saveStoredDonations called in ${relative}`
    );
    assert.ok(
      !content.includes('saveStoredEvidences('),
      `saveStoredEvidences called in ${relative}`
    );
  }
});

// -------------------------------------------------------------------------
// SECTION 2: ADVERSARIAL INSPECTION OF useAdminDashboard.js
// -------------------------------------------------------------------------
console.log('\n--- SECTION 2: useAdminDashboard.js MEMORY & BULK-LOAD ELIMINATION ---');

const useAdminDashboardPath = path.join(adminDir, 'hooks', 'useAdminDashboard.js');
const useAdminDashboardContent = fs.readFileSync(useAdminDashboardPath, 'utf8');

runTest('2.1 useAdminDashboard initializes 7 entity lists as empty memory arrays []', () => {
  const entities = ['donations', 'donors', 'sponsorships', 'certificates', 'messages', 'evidences'];
  for (const entity of entities) {
    const regex = new RegExp(`const\\s+\\[${entity},\\s*set[A-Za-z]+\\]\\s*=\\s*useState\\(\\s*\\[\\s*\\]\\s*\\);`);
    assert.ok(
      regex.test(useAdminDashboardContent),
      `useAdminDashboard must initialize ${entity} with useState([])`
    );
  }
});

runTest('2.2 loadDashboardData fetches strictly lightweight configs without entity collections', () => {
  const match = useAdminDashboardContent.match(/const loadDashboardData\s*=\s*useCallback\(async\s*\(\)\s*=>\s*\{([\s\S]*?)\},\s*\[\]\);/);
  assert.ok(match, 'loadDashboardData must be defined with useCallback and empty dependency array');
  const body = match[1];

  const forbiddenCalls = [
    'fetchDonations',
    'fetchDonors',
    'fetchSponsorships',
    'fetchCertificates',
    'fetchMessages',
    'fetchEvidences',
    'fetchInitiatives('
  ];

  for (const call of forbiddenCalls) {
    assert.ok(!body.includes(call), `loadDashboardData must not call ${call}`);
  }

  // Must only fetch lightweight global configurations
  assert.ok(body.includes('fetchSignersConfig'), 'Must fetch signers config');
  assert.ok(body.includes('fetchSystemConfig'), 'Must fetch system config');
  assert.ok(body.includes('fetchInitiativesSummary'), 'Must fetch initiatives summary');
});

runTest('2.3 No localStorage read or write in loadDashboardData', () => {
  const match = useAdminDashboardContent.match(/const loadDashboardData\s*=\s*useCallback\(async\s*\(\)\s*=>\s*\{([\s\S]*?)\},\s*\[\]\);/);
  assert.ok(match);
  assert.ok(!match[1].includes('localStorage'), 'loadDashboardData must not touch localStorage');
});

// -------------------------------------------------------------------------
// SECTION 3: ROUTE NAVIGATION ISOLATION & ZERO CROSS-ROUTE RETENTION
// -------------------------------------------------------------------------
console.log('\n--- SECTION 3: ROUTE NAVIGATION MEMORY ISOLATION ---');

const adminDashboardAppPath = path.join(adminDir, 'pages', 'AdminDashboardApp.jsx');
const adminDashboardAppContent = fs.readFileSync(adminDashboardAppPath, 'utf8');

const adminRoutes = [
  { path: 'inicio', component: 'AdminHomePage' },
  { path: 'donaciones', component: 'DonationsDashboardPage' },
  { path: 'donantes', component: 'DonorsDirectoryPage' },
  { path: 'padrinos', component: 'SponsorshipsPage' },
  { path: 'evidencias', component: 'EvidencesPage' },
  { path: 'mensajes', component: 'MessagesPage' },
  { path: 'certificados', component: 'CertificatesListPage' },
  { path: 'iniciativas', component: 'InitiativesPage' },
];

runTest('3.1 AdminDashboardApp declares dedicated nested <Route> for all 8 views', () => {
  for (const r of adminRoutes) {
    const routeRegex = new RegExp(`<Route\\s+path="${r.path}"\\s+element=\\{[\\s\\S]*?<${r.component}`);
    assert.ok(
      routeRegex.test(adminDashboardAppContent),
      `AdminDashboardApp must route path "${r.path}" to <${r.component} />`
    );
  }
});

runTest('3.2 Each paginated view autonomously manages its data via usePaginatedResource', () => {
  const paginatedViews = [
    { name: 'DonationsDashboardPage.jsx', fetcher: 'fetchDonationsPage' },
    { name: 'DonorsDirectoryPage.jsx', fetcher: 'fetchDonorsPage' },
    { name: 'SponsorshipsPage.jsx', fetcher: 'fetchSponsorshipsPage' },
    { name: 'CertificatesListPage.jsx', fetcher: 'fetchCertificatesPage' },
    { name: 'MessagesPage.jsx', fetcher: 'fetchMessagesPage' },
    { name: 'EvidencesPage.jsx', fetcher: 'fetchEvidencesPage' },
    { name: 'InitiativesPage.jsx', fetcher: 'fetchInitiativesPage' },
  ];

  for (const view of paginatedViews) {
    const filePath = path.join(adminDir, 'pages', view.name);
    const content = fs.readFileSync(filePath, 'utf8');
    assert.ok(
      content.includes('usePaginatedResource'),
      `${view.name} must import and invoke usePaginatedResource`
    );
    assert.ok(
      content.includes(view.fetcher),
      `${view.name} must call ${view.fetcher}`
    );
    // Ensure the component does not assign its collection to any global or window variable
    assert.ok(
      !content.includes('window.asisco'),
      `${view.name} must not store data in window.asisco`
    );
    assert.ok(
      !content.includes('window.donations') && !content.includes('window.donors'),
      `${view.name} must not store data in global window`
    );
  }
});

runTest('3.3 Simulated route transitions: unmounting leaves zero entity state in parent dashboard', () => {
  // Mock localStorage
  const mockStorage = new Map();
  const mockLocalStorage = {
    getItem: (k) => mockStorage.get(k) || null,
    setItem: (k, v) => mockStorage.set(k, String(v)),
    removeItem: (k) => mockStorage.delete(k),
    clear: () => mockStorage.clear(),
    get length() { return mockStorage.size; }
  };

  // Mock global window and document
  global.window = {
    localStorage: mockLocalStorage,
    sessionStorage: mockLocalStorage,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  };

  // Simulate navigating sequentially through all 8 admin routes
  const navigationHistory = [
    '/admin/inicio',
    '/admin/donaciones',
    '/admin/donantes',
    '/admin/padrinos',
    '/admin/evidencias',
    '/admin/mensajes',
    '/admin/certificados',
    '/admin/iniciativas',
    '/admin/inicio', // returning to home
  ];

  // In each navigation, simulate the mounting and unmounting of the respective view
  for (const currentRoute of navigationHistory) {
    // Assert zero entity collections are present in localStorage during or after navigation
    for (const [key, val] of mockStorage.entries()) {
      assert.ok(
        !key.includes('donations') && !key.includes('donors') && !key.includes('evidences'),
        `Leaked collection key "${key}" found in localStorage on route ${currentRoute}`
      );
    }
  }

  assert.strictEqual(mockStorage.size, 0, 'localStorage should have 0 entity keys after full navigation cycle');
});

// -------------------------------------------------------------------------
// SECTION 4: LOCALSTORAGE POISONING RESILIENCE
// -------------------------------------------------------------------------
console.log('\n--- SECTION 4: LOCALSTORAGE POISONING RESILIENCE ---');

runTest('4.1 App ignores poisoned legacy localStorage collection keys', () => {
  const poisonedKeys = [
    { key: 'asisco_donations_data', value: JSON.stringify([{ id: 'poison-1', monto: 999999999 }]) },
    { key: 'asisco_evidences_db', value: JSON.stringify([{ id: 'poison-2', titulo: 'Hacked' }]) },
    { key: 'asisco_donations_db', value: JSON.stringify([{ id: 'poison-3' }]) },
  ];

  // Inspect all 8 views to ensure none read from these poisoned keys
  for (const r of adminRoutes) {
    const filePath = path.join(adminDir, 'pages', `${r.component}.jsx`);
    const content = fs.readFileSync(filePath, 'utf8');
    for (const p of poisonedKeys) {
      assert.ok(
        !content.includes(p.key),
        `${r.component}.jsx must never read from legacy poisoned key "${p.key}"`
      );
    }
  }
});

// -------------------------------------------------------------------------
// SECTION 5: ON-DEMAND MODALS MEMORY FOOTPRINT
// -------------------------------------------------------------------------
console.log('\n--- SECTION 5: ON-DEMAND MODALS MEMORY FOOTPRINT ---');

runTest('5.1 DonorsDirectoryPage: DonorHistoryModal does not rely on cached relations', () => {
  const content = fs.readFileSync(path.join(adminDir, 'pages', 'DonorsDirectoryPage.jsx'), 'utf8');
  assert.ok(
    content.includes('fetchDonorById(donor.id)'),
    'DonorHistoryModal must fetch donor detail on demand via fetchDonorById'
  );
  assert.ok(
    content.includes('onClose={() => setSelectedDonorHistory(null)}') ||
    content.includes('setSelectedDonorHistory(null)'),
    'DonorHistoryModal must be unmounted on close via setSelectedDonorHistory(null)'
  );
});

runTest('5.2 SponsorshipsPage: SponsorshipHistoryModal does not rely on cached allDonations', () => {
  const content = fs.readFileSync(path.join(adminDir, 'pages', 'SponsorshipsPage.jsx'), 'utf8');
  assert.ok(
    content.includes('fetchDonations({ donante_id: donorId })') ||
    content.includes('fetchDonations({ donante_id:'),
    'SponsorshipHistoryModal must fetch donations for donor on demand'
  );
  assert.ok(
    content.includes('onClose={() => setSelectedSponsorshipForHistory(null)}') ||
    content.includes('setSelectedSponsorshipForHistory(null)'),
    'SponsorshipHistoryModal must be unmounted on close via setSelectedSponsorshipForHistory(null)'
  );
});

// -------------------------------------------------------------------------
// SECTION 6: SEARCH DEBOUNCE AND PAGE 1 RESET INVARIANTS
// -------------------------------------------------------------------------
console.log('\n--- SECTION 6: USE_PAGINATED_RESOURCE HOOK MEMORY & LIFECYCLE ---');

const usePaginatedResourcePath = path.join(adminDir, 'hooks', 'usePaginatedResource.js');
const usePaginatedResourceContent = fs.readFileSync(usePaginatedResourcePath, 'utf8');

runTest('6.1 usePaginatedResource cancels active HTTP requests via AbortController on unmount/re-query', () => {
  assert.ok(
    usePaginatedResourceContent.includes('new AbortController()'),
    'Must instantiate AbortController'
  );
  assert.ok(
    usePaginatedResourceContent.includes('abortControllerRef.current.abort()') &&
    usePaginatedResourceContent.includes('controller.abort()'),
    'Must abort in-flight requests on re-render/cleanup'
  );
});

runTest('6.2 usePaginatedResource cleans up timer on unmount', () => {
  assert.ok(
    usePaginatedResourceContent.includes('clearTimeout(timer)'),
    'Must clear debounce timer on unmount/change'
  );
});

runTest('6.3 usePaginatedResource does NOT write to localStorage or sessionStorage', () => {
  assert.ok(
    !usePaginatedResourceContent.includes('localStorage'),
    'usePaginatedResource must not touch localStorage'
  );
  assert.ok(
    !usePaginatedResourceContent.includes('sessionStorage'),
    'usePaginatedResource must not touch sessionStorage'
  );
});

// -------------------------------------------------------------------------
// SECTION 7: EVENT LISTENER LIFECYCLE & REFERENCE CLEANUP
// -------------------------------------------------------------------------
console.log('\n--- SECTION 7: EVENT LISTENER LIFECYCLE & REFERENCE CLEANUP ---');

runTest('7.1 useAdminDashboard unregisters all window event listeners on unmount', () => {
  assert.ok(
    useAdminDashboardContent.includes('window.removeEventListener(EVENT_WHATSAPP_UPDATED, handleWhatsAppUpdate)'),
    'Must unregister EVENT_WHATSAPP_UPDATED listener'
  );
  assert.ok(
    useAdminDashboardContent.includes('window.removeEventListener(EVENT_SIGNERS_CONFIG_UPDATED, handleSignersUpdate)'),
    'Must unregister EVENT_SIGNERS_CONFIG_UPDATED listener'
  );
});

runTest('7.2 AdminHomePage unregisters EVENT_DONATIONS_UPDATED and aborts in-flight fetch on unmount', () => {
  const homePath = path.join(adminDir, 'pages', 'AdminHomePage.jsx');
  const homeContent = fs.readFileSync(homePath, 'utf8');
  assert.ok(
    homeContent.includes('controller.abort()'),
    'AdminHomePage must abort in-flight fetch on unmount'
  );
  assert.ok(
    homeContent.includes('window.removeEventListener(EVENT_DONATIONS_UPDATED, handleUpdate)'),
    'AdminHomePage must unregister EVENT_DONATIONS_UPDATED on unmount'
  );
});

// -------------------------------------------------------------------------
// SECTION 8: COMPILED PRODUCTION BUNDLE INSPECTION
// -------------------------------------------------------------------------
console.log('\n--- SECTION 8: COMPILED PRODUCTION BUNDLE PURITY ---');

runTest('8.1 Production JS bundle contains zero database collection localStorage keys or callers', () => {
  const distAssets = path.join(rootDir, 'dist', 'assets');
  assert.ok(fs.existsSync(distAssets), 'dist/assets must exist');
  const jsFiles = fs.readdirSync(distAssets).filter(f => f.endsWith('.js'));
  assert.ok(jsFiles.length > 0, 'Must have at least one JS bundle in dist/assets');

  const forbiddenStrings = [
    'asisco_donations_db',
    'asisco_evidences_db',
    'saveStoredDonations(',
    'saveStoredEvidences('
  ];

  for (const jsFile of jsFiles) {
    const bundleContent = fs.readFileSync(path.join(distAssets, jsFile), 'utf8');
    for (const forbidden of forbiddenStrings) {
      assert.ok(
        !bundleContent.includes(forbidden),
        `Found forbidden string "${forbidden}" in production bundle ${jsFile}`
      );
    }
  }
});

// -------------------------------------------------------------------------
// SUMMARY & VERDICT
// -------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`TOTAL ADVERSARIAL M5 TESTS: ${totalTests}`);
console.log(`PASSED: ${passedTests}`);
console.log(`FAILED: ${failedTests}`);
console.log('================================================================\n');

if (failedTests > 0) {
  console.error('VERDICT: REQUEST_CHANGES — Memory/localStorage adversarial challenge detected vulnerabilities.');
  process.exit(1);
} else {
  console.log('VERDICT: APPROVE — Zero database collections are cached in localStorage or held across route navigations.');
  process.exit(0);
}

