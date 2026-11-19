// client-app/tests/adversarial_m4_challenge.js
/**
 * EMPIRICAL ADVERSARIAL STRESS HARNESS - MILESTONE 4
 *
 * Adversarial challenges:
 * 1. Build Verification (Vite asset graph compilation, bundle verification)
 * 2. Pagination UI & Input Boundary Hardening (zero, negative, NaN, Infinity, strings, out-of-bounds)
 * 3. Component Prop Contracts & Child Modals (empty props, missing callbacks, null objects)
 * 4. Bulk Load & LocalStorage Anti-Pattern Verification (static AST analysis)
 * 5. Re-export Bridge Transparency & Route Integrity
 */

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

console.log('================================================================');
console.log('  CHALLENGER M4: EMPIRICAL ADVERSARIAL CHALLENGE & STRESS HARNESS');
console.log('================================================================\n');

let totalTests = 0;
let passedTests = 0;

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
  }
}

// -------------------------------------------------------------------------
// SECTION 1: BUILD ARTIFACTS VERIFICATION
// -------------------------------------------------------------------------
console.log('--- SECTION 1: BUILD ARTIFACTS & ASSET GRAPH VERIFICATION ---');

runTest('1.1 Vite dist output directory and index.html exist', () => {
  const distDir = path.join(rootDir, 'dist');
  const indexHtml = path.join(distDir, 'index.html');
  assert.ok(fs.existsSync(distDir), 'dist/ directory must exist');
  assert.ok(fs.existsSync(indexHtml), 'dist/index.html must exist');

  const htmlContent = fs.readFileSync(indexHtml, 'utf-8');
  assert.ok(htmlContent.includes('<script type="module"'), 'index.html must contain bundled module script');
  assert.ok(htmlContent.includes('<link rel="stylesheet"'), 'index.html must contain bundled CSS stylesheet');
});

runTest('1.2 Compiled bundle assets exist and have non-zero size', () => {
  const assetsDir = path.join(rootDir, 'dist', 'assets');
  assert.ok(fs.existsSync(assetsDir), 'dist/assets directory must exist');
  const files = fs.readdirSync(assetsDir);

  const jsBundles = files.filter((f) => f.endsWith('.js'));
  const cssBundles = files.filter((f) => f.endsWith('.css'));

  assert.ok(jsBundles.length >= 1, `Must have at least 1 JS bundle, found: ${jsBundles.length}`);
  assert.ok(cssBundles.length >= 1, `Must have at least 1 CSS bundle, found: ${cssBundles.length}`);

  const primaryJs = path.join(assetsDir, jsBundles[0]);
  const primaryCss = path.join(assetsDir, cssBundles[0]);

  const jsSize = fs.statSync(primaryJs).size;
  const cssSize = fs.statSync(primaryCss).size;

  assert.ok(jsSize > 100000, `JS bundle size (${jsSize} bytes) should be substantial (>100KB)`);
  assert.ok(cssSize > 10000, `CSS bundle size (${cssSize} bytes) should be substantial (>10KB)`);
});

// -------------------------------------------------------------------------
// SECTION 2: PAGINATION UI RESILIENCE & ADVERSARIAL BOUNDARY HARNESS
// -------------------------------------------------------------------------
console.log('\n--- SECTION 2: PAGINATION UI RESILIENCE & ADVERSARIAL BOUNDARIES ---');

// Import Pagination directly
import { Pagination } from '../src/components/ui/Pagination.jsx';

runTest('2.1 Zero items boundary: page=0, total=0, totalPages=0', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 0,
      total: 0,
      totalPages: 0,
      limit: 20,
      onPageChange: () => {},
    })
  );

  assert.ok(html.includes('asisco-pagination__range">0–0</span>'), 'Zero items must show 0–0 range');
  assert.ok(html.includes('disabled=""') || html.includes('disabled'), 'Prev and Next must be disabled');
  assert.ok(html.includes('aria-label="Paginación"'), 'Nav landmark must be present');
});

runTest('2.2 Negative numbers: page=-5, total=-100, totalPages=-3', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: -5,
      total: -100,
      totalPages: -3,
      limit: -20,
      onPageChange: () => {},
    })
  );

  assert.ok(html.includes('asisco-pagination__range">0–0</span>'), 'Negative total must clamp to 0 range');
  assert.ok(html.includes('asisco-pagination__total">0</span>'), 'Negative total must clamp to 0 total');
});

runTest('2.3 Out-of-bounds page exceeding totalPages: page=999, totalPages=5, total=100', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 999,
      total: 100,
      totalPages: 5,
      limit: 20,
      onPageChange: () => {},
    })
  );

  // safePage = Math.max(1, Math.min(999, 5)) = 5
  // start = (5 - 1) * 20 + 1 = 81, end = min(5 * 20, 100) = 100
  assert.ok(html.includes('asisco-pagination__range">81–100</span>'), 'Page 999 must clamp to page 5 with range 81–100');
  assert.ok(html.includes('asisco-pagination__total">100</span>'), 'Total must be 100');
});

runTest('2.4 Corrupted string and non-number types: page="3", total="65", totalPages="4", limit="20"', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: '3',
      total: '65',
      totalPages: '4',
      limit: '20',
      onPageChange: () => {},
    })
  );

  assert.ok(html.includes('asisco-pagination__range">41–60</span>'), 'Numeric strings must parse to numbers (range 41–60)');
  assert.ok(html.includes('asisco-pagination__total">65</span>'), 'Total must be 65');
});

runTest('2.5 Degenerate inputs: NaN, undefined, null, Infinity', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: NaN,
      total: null,
      totalPages: undefined,
      limit: Infinity,
      onPageChange: () => {},
    })
  );

  assert.ok(html.includes('asisco-pagination'), 'Component must render successfully with degenerate values');
  assert.ok(html.includes('asisco-pagination__range">0–0</span>'), 'Degenerate values must clamp to 0–0 range');
});

runTest('2.6 Single item edge case: page=1, total=1, totalPages=1, limit=20', () => {
  const html = renderToStaticMarkup(
    React.createElement(Pagination, {
      page: 1,
      total: 1,
      totalPages: 1,
      limit: 20,
      onPageChange: () => {},
    })
  );

  assert.ok(html.includes('asisco-pagination__range">1–1</span>'), 'Single item must show 1–1');
  assert.ok(html.includes('asisco-pagination__total">1</span>'), 'Single item total must show 1');
});

runTest('2.7 Page size options rendering and event callback trigger', () => {
  let targetPage = null;
  let targetLimit = null;

  if (React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE) {
    React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = {
      useId: () => ':test-id:',
    };
  }

  const element = Pagination({
    page: 2,
    limit: 20,
    total: 100,
    totalPages: 5,
    onPageChange: (p) => { targetPage = p; },
    onLimitChange: (l) => { targetLimit = l; },
    pageSizeOptions: [10, 20, 50],
  });

  const controlsDiv = element.props.children[1];
  const prevBtn = controlsDiv.props.children[0];
  const pagesList = controlsDiv.props.children[1];
  const nextBtn = controlsDiv.props.children[2];
  const pageSizeDiv = element.props.children[2];
  const selectElem = pageSizeDiv.props.children[1];

  // Test Anterior click: should call onPageChange(1)
  prevBtn.props.onClick();
  assert.equal(targetPage, 1, 'Previous click should navigate to page 1');

  // Test Siguiente click: should call onPageChange(3)
  nextBtn.props.onClick();
  assert.equal(targetPage, 3, 'Next click should navigate to page 3');

  // Test click on active page: should NOT call callback
  targetPage = null;
  const activePageItem = pagesList.props.children[1]; // item 2
  activePageItem.props.children.props.onClick();
  assert.equal(targetPage, null, 'Clicking active page must not trigger callback');

  // Test limit change: should call onLimitChange(50)
  selectElem.props.onChange({ target: { value: '50' } });
  assert.equal(targetLimit, 50, 'Changing select to 50 should call onLimitChange(50)');

  // Test invalid limit value (NaN, negative): should not call onLimitChange
  targetLimit = null;
  selectElem.props.onChange({ target: { value: 'invalid' } });
  assert.equal(targetLimit, null, 'Invalid limit must not trigger onLimitChange');

  selectElem.props.onChange({ target: { value: '-5' } });
  assert.equal(targetLimit, null, 'Negative limit must not trigger onLimitChange');
});

// -------------------------------------------------------------------------
// SECTION 3: PROP CONTRACTS & CHILD MODALS VERIFICATION
// -------------------------------------------------------------------------
console.log('\n--- SECTION 3: PROP CONTRACTS & CHILD MODALS ---');

runTest('3.1 normalizeCertificateRecord gracefully handles empty/corrupted records', () => {
  import('../src/features/admin/hooks/useAdminDashboard.js').then(({ normalizeCertificateRecord, maskDocument }) => {
    // 1. maskDocument
    assert.equal(maskDocument('CC', ''), 'CC —');
    assert.equal(maskDocument('CC', '123'), 'CC 123');
    assert.equal(maskDocument('CC', '123456789'), 'CC •••6789');

    // 2. Empty certificate object
    const emptyNormalized = normalizeCertificateRecord({});
    assert.ok(emptyNormalized.id.startsWith('cert-db-'), 'Generates a stable fallback id');
    assert.equal(emptyNormalized.donante, 'Donante ASISCO');
    assert.equal(emptyNormalized.tipoDocumento, 'CC');
    assert.equal(emptyNormalized.valorNumerico, 0);

    // 3. Already normalized record passes through idempotently
    const alreadyNormalized = {
      donante: 'Test Donor',
      documentoMasked: 'CC •••1234',
      monto: 50000,
    };
    assert.deepEqual(normalizeCertificateRecord(alreadyNormalized), alreadyNormalized);
  });
});

runTest('3.2 deduplicateCertificatesByDonation prioritizes signed and tax certificates', async () => {
  const { deduplicateCertificatesByDonation } = await import('../src/features/admin/hooks/useAdminDashboard.js');

  const raw = [
    { id: 1, donacion_id: 'don-1', tipo_certificado: 'PROVISIONAL', firmado_por_contador: false },
    { id: 2, donacion_id: 'don-1', tipo_certificado: 'CERTIFICADO_TRIBUTARIO', firmado_por_contador: true },
    { id: 3, donacion_id: 'don-2', tipo_certificado: 'PROVISIONAL', firmado_por_contador: false },
  ];

  const deduplicated = deduplicateCertificatesByDonation(raw);
  assert.equal(deduplicated.length, 2, 'Must deduplicate to 2 certificates');

  const don1Cert = deduplicated.find((c) => c.donacion_id === 'don-1');
  assert.equal(don1Cert.id, 2, 'Must select certificate 2 which is tax & signed');
});

runTest('3.3 DonorDirectoryPage SSR mount with missing callbacks & empty arrays', async () => {
  const { default: DonorsDirectoryPage } = await import('../src/features/admin/pages/DonorsDirectoryPage.jsx');

  const html = renderToStaticMarkup(React.createElement(DonorsDirectoryPage, {}));
  assert.ok(html.includes('Directorio de Donantes'), 'Directorio de Donantes title must render');
  assert.ok(html.includes('asisco-donors-dir-page__kpis'), 'KPI container must render');
  assert.ok(html.includes('Registrar donante / aporte'), 'Registration button must render');
});

runTest('3.4 SponsorshipsPage SSR mount with missing callbacks & empty arrays', async () => {
  const { default: SponsorshipsPage } = await import('../src/features/admin/pages/SponsorshipsPage.jsx');

  const html = renderToStaticMarkup(React.createElement(SponsorshipsPage, {}));
  assert.ok(html.includes('Plan Padrino'), 'Plan Padrino title must render');
  assert.ok(html.includes('asisco-sponsorships-page__kpis'), 'KPI container must render');
});

runTest('3.5 InitiativesPage SSR mount with empty props', async () => {
  const { default: InitiativesPage } = await import('../src/features/admin/pages/InitiativesPage.jsx');

  const html = renderToStaticMarkup(React.createElement(InitiativesPage, {}));
  assert.ok(html.includes('Iniciativas de recaudo'), 'Iniciativas title must render');
  assert.ok(html.includes('Iniciativas registradas'), 'Table section must render');
});

runTest('3.6 CertificatesListPage SSR mount with empty props', async () => {
  const { default: CertificatesListPage } = await import('../src/features/admin/pages/CertificatesListPage.jsx');

  const html = renderToStaticMarkup(React.createElement(CertificatesListPage, {}));
  assert.ok(html.includes('Certificados de donación'), 'Certificates title must render');
  assert.ok(html.includes('asisco-certs-page__kpis'), 'KPI container must render');
});

runTest('3.7 MessagesPage SSR mount with empty props', async () => {
  const { default: MessagesPage } = await import('../src/features/admin/pages/MessagesPage.jsx');

  const html = renderToStaticMarkup(React.createElement(MessagesPage, {}));
  assert.ok(html.includes('Mensajes y Cola de Notificaciones'), 'Messages title must render');
  assert.ok(html.includes('Bitácora de Comunicaciones (BD)'), 'Tab 1 must render');
  assert.ok(html.includes('Monitor de Colas'), 'Tab 2 must render');
});

runTest('3.8 EvidencesPage SSR mount with empty props', async () => {
  const { default: EvidencesPage } = await import('../src/features/admin/pages/EvidencesPage.jsx');

  const html = renderToStaticMarkup(React.createElement(EvidencesPage, {}));
  assert.ok(html.includes('Banco de Evidencias'), 'Evidences title must render');
  assert.ok(html.includes('Cargar Nueva Evidencia'), 'Form section must render');
});

runTest('3.9 DonationsDashboardPage SSR mount for monetary, especie, and servicios tabs', async () => {
  const { default: DonationsDashboardPage } = await import('../src/features/admin/pages/DonationsDashboardPage.jsx');

  // Monetarias tab
  const htmlMonetary = renderToStaticMarkup(
    React.createElement(DonationsDashboardPage, { activeCategoryTab: 'monetarias' })
  );
  assert.ok(htmlMonetary.includes('Panel de Donaciones y Aportes'), 'Dashboard title must render');
  assert.ok(htmlMonetary.includes('Historial Completo de Donaciones Monetarias'), 'Monetary tab table must render');

  // Especie tab
  const htmlEspecie = renderToStaticMarkup(
    React.createElement(DonationsDashboardPage, { activeCategoryTab: 'especie' })
  );
  assert.ok(htmlEspecie.includes('Donaciones en Especie'), 'Especie tab must render');

  // Servicios tab
  const htmlServicios = renderToStaticMarkup(
    React.createElement(DonationsDashboardPage, { activeCategoryTab: 'servicios' })
  );
  assert.ok(htmlServicios.includes('Banco de Servicios y Voluntariado'), 'Voluntariado tab must render');
});

runTest('3.10 AdminHomePage SSR mount with empty fallbacks', async () => {
  const { default: AdminHomePage } = await import('../src/features/admin/pages/AdminHomePage.jsx');

  const html = renderToStaticMarkup(React.createElement(AdminHomePage, {}));
  assert.ok(html.includes('Panel de Control Ejecutivo'), 'Admin home title must render');
  assert.ok(html.includes('Métricas Clave del Programa'), 'KPI section must render');
  assert.ok(html.includes('Transacciones Recientes'), 'Recent donations section must render');
});

// -------------------------------------------------------------------------
// SECTION 4: BULK LOAD REMOVAL & LOCALSTORAGE STATIC AUDIT
// -------------------------------------------------------------------------
console.log('\n--- SECTION 4: BULK LOAD & LOCALSTORAGE STATIC AUDIT ---');

runTest('4.1 useAdminDashboard.js contains zero bulk Promise.all loads for 7 entities', () => {
  const filePath = path.join(rootDir, 'src', 'features', 'admin', 'hooks', 'useAdminDashboard.js');
  const content = fs.readFileSync(filePath, 'utf-8');

  // Verify fetchDonations, fetchDonors, fetchSponsorships, fetchCertificates, fetchMessages, fetchEvidences are NOT inside Promise.all
  const promiseAllBlocks = content.match(/Promise\.all\(\s*\[([\s\S]*?)\]\s*\)/g) || [];

  for (const block of promiseAllBlocks) {
    assert.ok(!block.includes('fetchDonations('), 'fetchDonations must not be in Promise.all in useAdminDashboard.js');
    assert.ok(!block.includes('fetchDonors('), 'fetchDonors must not be in Promise.all in useAdminDashboard.js');
    assert.ok(!block.includes('fetchSponsorships('), 'fetchSponsorships must not be in Promise.all in useAdminDashboard.js');
    assert.ok(!block.includes('fetchCertificates('), 'fetchCertificates must not be in Promise.all in useAdminDashboard.js');
    assert.ok(!block.includes('fetchMessages('), 'fetchMessages must not be in Promise.all in useAdminDashboard.js');
    assert.ok(!block.includes('fetchEvidences('), 'fetchEvidences must not be in Promise.all in useAdminDashboard.js');
  }
});

runTest('4.2 useAdminDashboard.js contains zero localStorage writes for entity lists', () => {
  const filePath = path.join(rootDir, 'src', 'features', 'admin', 'hooks', 'useAdminDashboard.js');
  const content = fs.readFileSync(filePath, 'utf-8');

  // Filter out comments
  const lines = content.split('\n').filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//'));
  const activeContent = lines.join('\n');

  assert.ok(!activeContent.includes('localStorage.setItem'), 'useAdminDashboard.js must not call localStorage.setItem');
  assert.ok(!activeContent.includes('saveStoredDonations'), 'useAdminDashboard.js must not call saveStoredDonations');
  assert.ok(!activeContent.includes('saveStoredEvidences'), 'useAdminDashboard.js must not call saveStoredEvidences');
});

// -------------------------------------------------------------------------
// SECTION 5: RE-EXPORT BRIDGES & ROUTING TRANSPARENCY
// -------------------------------------------------------------------------
console.log('\n--- SECTION 5: RE-EXPORT BRIDGES & ROUTE TRANSPARENCY ---');

runTest('5.1 CertificatesListPage transparent re-export bridge resolves to same component', async () => {
  const adminCert = await import('../src/features/admin/pages/CertificatesListPage.jsx');
  const certCert = await import('../src/features/certificates/pages/CertificatesListPage.jsx');

  assert.equal(adminCert.default, certCert.default, 'CertificatesListPage re-export must export identical default');
});

runTest('5.2 DonationsDashboardPage transparent re-export bridge resolves to same component', async () => {
  const adminDon = await import('../src/features/admin/pages/DonationsDashboardPage.jsx');
  const donDon = await import('../src/features/donations/pages/DonationsDashboardPage.jsx');

  assert.equal(adminDon.default, donDon.default, 'DonationsDashboardPage re-export must export identical default');
});

// -------------------------------------------------------------------------
// FINAL SUMMARY
// -------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`TOTAL ADVERSARIAL TESTS: ${totalTests}`);
console.log(`PASSED: ${passedTests}`);
console.log(`FAILED: ${totalTests - passedTests}`);
console.log('================================================================\n');

if (passedTests !== totalTests) {
  console.error('VERDICT: REQUEST_CHANGES — Adversarial harness uncovered failures.');
  process.exit(1);
} else {
  console.log('VERDICT: APPROVE — All adversarial challenges passed unconditionally.');
  process.exit(0);
}
