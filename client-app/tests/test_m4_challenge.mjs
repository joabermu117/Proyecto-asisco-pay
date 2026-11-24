// client-app/tests/test_m4_challenge.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const adminDir = path.join(srcDir, 'features', 'admin');

console.log('===============================================================');
console.log('   CHALLENGER M4: ADVERSARIAL CACHE & MEMORY CHALLENGE SUITE   ');
console.log('===============================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(`       Error: ${err.message}`);
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// 1. ADVERSARIAL INSPECTION OF useAdminDashboard.js
// -----------------------------------------------------------------------------
console.log('--- 1. Inspecting useAdminDashboard.js for Bulk Load & Caching Anti-patterns ---');

const useAdminDashboardPath = path.join(adminDir, 'hooks', 'useAdminDashboard.js');
const useAdminDashboardContent = fs.readFileSync(useAdminDashboardPath, 'utf8');

runTest('useAdminDashboard.js: saveStoredDonations must NOT be called or imported', () => {
  assert(
    !useAdminDashboardContent.includes('saveStoredDonations'),
    'saveStoredDonations is still present in useAdminDashboard.js'
  );
});

runTest('useAdminDashboard.js: saveStoredEvidences must NOT be called or imported', () => {
  assert(
    !useAdminDashboardContent.includes('saveStoredEvidences'),
    'saveStoredEvidences is still present in useAdminDashboard.js'
  );
});

runTest('useAdminDashboard.js: loadDashboardData must NOT bulk fetch the 7 collections', () => {
  // Extract loadDashboardData body
  const match = useAdminDashboardContent.match(/const loadDashboardData\s*=\s*useCallback\(async\s*\(\)\s*=>\s*\{([\s\S]*?)\},\s*\[\]\);/);
  assert(match, 'Could not find loadDashboardData in useAdminDashboard.js');
  const body = match[1];

  const forbiddenCalls = [
    'fetchDonations',
    'fetchDonors',
    'fetchSponsorships',
    'fetchCertificates',
    'fetchMessages',
    'fetchEvidences',
  ];

  for (const forbidden of forbiddenCalls) {
    assert(
      !body.includes(forbidden),
      `loadDashboardData still calls ${forbidden} during initial load!`
    );
  }

  // Verify only global configurations are fetched
  assert(body.includes('fetchSignersConfig'), 'loadDashboardData should fetch signers config');
  assert(body.includes('fetchSystemConfig'), 'loadDashboardData should fetch system config');
  assert(body.includes('fetchInitiativesSummary'), 'loadDashboardData should fetch initiatives summary');
});

runTest('useAdminDashboard.js: No localStorage collection writes', () => {
  const localStorageWrites = useAdminDashboardContent.match(/localStorage\.setItem\((.*?)\)/g) || [];
  for (const call of localStorageWrites) {
    assert(
      !call.includes('donations') && !call.includes('evidences') && !call.includes('donors'),
      `Suspicious localStorage.setItem in useAdminDashboard.js: ${call}`
    );
  }
});

// -----------------------------------------------------------------------------
// 2. ADVERSARIAL INSPECTION OF ALL 8 ADMIN PAGES
// -----------------------------------------------------------------------------
console.log('\n--- 2. Inspecting All 8 Admin Views for Server Pagination & Zero Caching ---');

const pages = [
  {
    name: 'InitiativesPage.jsx',
    path: path.join(adminDir, 'pages', 'InitiativesPage.jsx'),
    mustHavePagination: true,
    mustHaveStats: 'fetchInitiativesStats',
    mustHavePaginatedResource: 'fetchInitiativesPage',
  },
  {
    name: 'MessagesPage.jsx',
    path: path.join(adminDir, 'pages', 'MessagesPage.jsx'),
    mustHavePagination: true,
    mustHaveStats: 'fetchMessagesStats',
    mustHavePaginatedResource: 'fetchMessagesPage',
  },
  {
    name: 'EvidencesPage.jsx',
    path: path.join(adminDir, 'pages', 'EvidencesPage.jsx'),
    mustHavePagination: true,
    mustHaveStats: 'fetchEvidencesStats',
    mustHavePaginatedResource: 'fetchEvidencesPage',
  },
  {
    name: 'CertificatesListPage.jsx',
    path: path.join(adminDir, 'pages', 'CertificatesListPage.jsx'),
    mustHavePagination: true,
    mustHaveStats: 'fetchCertificatesStats',
    mustHavePaginatedResource: 'fetchCertificatesPage',
  },
  {
    name: 'SponsorshipsPage.jsx',
    path: path.join(adminDir, 'pages', 'SponsorshipsPage.jsx'),
    mustHavePagination: true,
    mustHaveStats: 'fetchSponsorshipsStats',
    mustHavePaginatedResource: 'fetchSponsorshipsPage',
  },
  {
    name: 'DonorsDirectoryPage.jsx',
    path: path.join(adminDir, 'pages', 'DonorsDirectoryPage.jsx'),
    mustHavePagination: true,
    mustHaveStats: 'fetchDonorsStats',
    mustHavePaginatedResource: 'fetchDonorsPage',
  },
  {
    name: 'DonationsDashboardPage.jsx',
    path: path.join(adminDir, 'pages', 'DonationsDashboardPage.jsx'),
    mustHavePagination: true,
    mustHaveStats: 'fetchDonationsStats',
    mustHavePaginatedResource: 'fetchDonationsPage',
  },
  {
    name: 'AdminHomePage.jsx',
    path: path.join(adminDir, 'pages', 'AdminHomePage.jsx'),
    mustHavePagination: false, // Home has top 5 slice + stats
    mustHaveStats: 'fetchDonationsStats',
    mustHavePaginatedResource: null,
  },
];

for (const page of pages) {
  const content = fs.readFileSync(page.path, 'utf8');

  runTest(`${page.name}: Zero localStorage writes for collections`, () => {
    assert(
      !content.includes('saveStoredDonations'),
      `${page.name} calls saveStoredDonations`
    );
    assert(
      !content.includes('saveStoredEvidences'),
      `${page.name} calls saveStoredEvidences`
    );
    const lsWrites = content.match(/localStorage\.setItem/g);
    assert(!lsWrites, `${page.name} writes directly to localStorage`);
  });

  if (page.mustHavePaginatedResource) {
    runTest(`${page.name}: Instantiates usePaginatedResource with ${page.mustHavePaginatedResource}`, () => {
      assert(
        content.includes('usePaginatedResource'),
        `${page.name} does not import or use usePaginatedResource`
      );
      assert(
        content.includes(page.mustHavePaginatedResource),
        `${page.name} does not use ${page.mustHavePaginatedResource}`
      );
    });
  }

  if (page.mustHavePagination) {
    runTest(`${page.name}: Renders <Pagination /> component with server page controls`, () => {
      assert(
        content.includes('<Pagination') || content.includes('<Pagination'),
        `${page.name} does not render <Pagination />`
      );
      assert(content.includes('totalPages'), `${page.name} does not pass totalPages to Pagination`);
    });
  }

  if (page.mustHaveStats) {
    runTest(`${page.name}: Queries server aggregation endpoint ${page.mustHaveStats}`, () => {
      assert(
        content.includes(page.mustHaveStats),
        `${page.name} does not query ${page.mustHaveStats}`
      );
    });
  }
}

// -----------------------------------------------------------------------------
// 3. ADVERSARIAL INSPECTION OF ON-DEMAND MODALS
// -----------------------------------------------------------------------------
console.log('\n--- 3. Inspecting On-Demand Loading in Modals ---');

runTest('DonorsDirectoryPage.jsx: DonorHistoryModal loads details on demand via fetchDonorById', () => {
  const content = fs.readFileSync(path.join(adminDir, 'pages', 'DonorsDirectoryPage.jsx'), 'utf8');
  assert(content.includes('fetchDonorById(donor.id)'), 'DonorHistoryModal must call fetchDonorById(donor.id)');
  assert(!content.includes('donors.map((d) => d.donations)'), 'Donor list should not expect eager donations');
});

runTest('SponsorshipsPage.jsx: SponsorshipHistoryModal loads donations on demand via fetchDonations({ donante_id })', () => {
  const content = fs.readFileSync(path.join(adminDir, 'pages', 'SponsorshipsPage.jsx'), 'utf8');
  assert(content.includes('fetchDonations({ donante_id: donorId })'), 'SponsorshipHistoryModal must query donations for specific donor on demand');
  assert(!content.includes('allDonations.filter'), 'SponsorshipsPage must not scan an eager allDonations array');
});

runTest('AdminHomePage.jsx: Queries recent transactions with limit: 5 without bulk download', () => {
  const content = fs.readFileSync(path.join(adminDir, 'pages', 'AdminHomePage.jsx'), 'utf8');
  assert(content.includes('fetchDonationsPage({ page: 1, limit: 5 }'), 'AdminHomePage must query donations page with limit: 5');
});

// -----------------------------------------------------------------------------
// 4. CHECK GLOBAL LOCALSTORAGE POLLUTION ACROSS CLIENT-APP
// -----------------------------------------------------------------------------
console.log('\n--- 4. Checking Global LocalStorage & Memory Footprint ---');

runTest('Repository audit: saveStoredDonations is never called in client-app runtime flows', () => {
  const files = [
    useAdminDashboardPath,
    ...pages.map((p) => p.path),
    path.join(srcDir, 'App.jsx'),
    path.join(srcDir, 'features', 'admin', 'pages', 'AdminDashboardApp.jsx'),
  ];

  for (const filePath of files) {
    const text = fs.readFileSync(filePath, 'utf8');
    assert(!text.includes('saveStoredDonations('), `Found call to saveStoredDonations in ${filePath}`);
    assert(!text.includes('saveStoredEvidences('), `Found call to saveStoredEvidences in ${filePath}`);
  }
});

// -----------------------------------------------------------------------------
// 5. BUILD INTEGRITY VERIFICATION
// -----------------------------------------------------------------------------
console.log('\n--- 5. Checking Build Artifacts ---');

runTest('Vite production build: dist/index.html and dist/assets exist', () => {
  const distDir = path.join(rootDir, 'dist');
  assert(fs.existsSync(distDir), 'dist directory does not exist. Run npm run build.');
  const indexHtml = path.join(distDir, 'index.html');
  assert(fs.existsSync(indexHtml), 'dist/index.html does not exist.');
  const assetsDir = path.join(distDir, 'assets');
  assert(fs.existsSync(assetsDir), 'dist/assets directory does not exist.');
  const assetFiles = fs.readdirSync(assetsDir);
  const jsBundles = assetFiles.filter((f) => f.endsWith('.js'));
  const cssBundles = assetFiles.filter((f) => f.endsWith('.css'));
  assert(jsBundles.length > 0, 'No JS bundles found in dist/assets');
  assert(cssBundles.length > 0, 'No CSS bundles found in dist/assets');
});

console.log('\n===============================================================');
console.log(`RESULTS: ${passedTests}/${totalTests} Passed | ${failedTests} Failed`);
console.log('===============================================================');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
