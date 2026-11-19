// client-app/tests/test_admin_api.js
import assert from 'node:assert/strict';
import * as adminApi from '../src/features/admin/services/adminApi.js';

console.log('=== TEST SUITE 1: adminApi.js Interface & Conformance ===');

// 1. Check all 14 new exports + adminApiRequestWithMeta (15 total)
const REQUIRED_NEW_EXPORTS = [
  'adminApiRequestWithMeta',
  'fetchDonationsPage',
  'fetchDonorsPage',
  'fetchSponsorshipsPage',
  'fetchCertificatesPage',
  'fetchMessagesPage',
  'fetchEvidencesPage',
  'fetchInitiativesPage',
  'fetchDonationsStats',
  'fetchDonorsStats',
  'fetchSponsorshipsStats',
  'fetchCertificatesStats',
  'fetchMessagesStats',
  'fetchEvidencesStats',
  'fetchInitiativesStats',
];

console.log('\n[1.1] Checking required new exports in adminApi.js...');
for (const exportName of REQUIRED_NEW_EXPORTS) {
  assert(
    exportName in adminApi,
    `Missing required export: ${exportName} in adminApi.js`
  );
  assert.equal(
    typeof adminApi[exportName],
    'function',
    `Export ${exportName} is not a function (got ${typeof adminApi[exportName]})`
  );
  console.log(`  ✓ ${exportName} is present and is a function`);
}

// 2. Check all legacy exports are present and intact
const REQUIRED_LEGACY_EXPORTS = [
  'adminApiRequest',
  'fetchDonors',
  'fetchDonorById',
  'createDonor',
  'updateDonor',
  'deleteDonor',
  'fetchDonations',
  'fetchDonationById',
  'createAdminDonation',
  'updateDonation',
  'updateInKindDeliveryStatus',
  'simulateWompiStatus',
  'deleteDonation',
  'fetchSponsorships',
  'fetchSponsorshipById',
  'createSponsorship',
  'updateSponsorshipStatus',
  'updateSponsorship',
  'fetchSignersConfig',
  'saveSignersConfigApi',
  'fetchCertificates',
  'createCertificate',
  'updateCertificate',
  'signCertificate',
  'deleteCertificate',
  'fetchMessages',
  'createContributorMessage',
  'updateContributorMessage',
  'updateMessageDeliveryStatus',
  'deleteContributorMessage',
  'fetchEvidences',
  'fetchEvidenceById',
  'createEvidence',
  'updateEvidence',
  'deleteEvidence',
  'addEvidencePhoto',
  'deleteEvidencePhoto',
  'fetchSystemConfig',
  'updateSystemConfigApi',
  'fetchInitiatives',
  'fetchInitiativesSummary',
  'createInitiativeApi',
  'updateInitiativeApi',
  'deleteInitiativeApi',
  // Compatibility aliases
  'fetchAdminDonations',
  'fetchAdminDonors',
  'fetchAdminSponsorships',
  'fetchAdminCertificates',
  'fetchAdminMessages',
  'fetchAdminEvidences',
  'fetchAdminInitiatives',
];

console.log('\n[1.2] Checking legacy exports in adminApi.js...');
for (const legacyName of REQUIRED_LEGACY_EXPORTS) {
  assert(
    legacyName in adminApi,
    `Missing legacy export: ${legacyName} in adminApi.js`
  );
  assert.equal(
    typeof adminApi[legacyName],
    'function',
    `Legacy export ${legacyName} is not a function`
  );
  console.log(`  ✓ Legacy export ${legacyName} is intact`);
}

// 3. Mock HTTP fetch tests to stress test endpoint routing, payload unwrapping, and metadata
console.log('\n[1.3] Stress testing HTTP request execution & response envelopes...');

const originalFetch = globalThis.fetch;
let capturedRequests = [];

function setupMockFetch(responder) {
  capturedRequests = [];
  globalThis.fetch = async (url, options) => {
    capturedRequests.push({ url: String(url), options });
    return responder(url, options);
  };
}

function restoreFetch() {
  globalThis.fetch = originalFetch;
  capturedRequests = [];
}

try {
  // Test A: adminApiRequestWithMeta preserves both data and meta
  setupMockFetch(async (url) => {
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: [{ id: '1', nombre: 'Test Donor' }],
        meta: {
          timestamp: '2026-11-10T00:00:00Z',
          pagination: {
            page: 1,
            limit: 20,
            total: 100,
            totalPages: 5,
            hasNext: true,
            hasPrev: false,
          },
        },
      }),
    };
  });

  const resMeta = await adminApi.adminApiRequestWithMeta('/donors?page=1&limit=20');
  assert.deepEqual(resMeta.data, [{ id: '1', nombre: 'Test Donor' }]);
  assert(resMeta.meta !== null, 'meta should not be null');
  assert.equal(resMeta.meta.pagination.total, 100);
  assert.equal(resMeta.meta.pagination.totalPages, 5);
  console.log('  ✓ adminApiRequestWithMeta correctly returns { data, meta }');

  // Test B: legacy adminApiRequest unwraps data and drops meta
  const resLegacy = await adminApi.adminApiRequest('/donors');
  assert.deepEqual(resLegacy, [{ id: '1', nombre: 'Test Donor' }]);
  assert.equal(resLegacy.meta, undefined, 'legacy adminApiRequest should not wrap in meta');
  console.log('  ✓ legacy adminApiRequest preserves unwrapped data contract');

  // Test C: endpoint routing and parameter passing for all 7 Page fetchers
  const pageFetchers = [
    { fn: adminApi.fetchDonationsPage, path: '/donations' },
    { fn: adminApi.fetchDonorsPage, path: '/donors' },
    { fn: adminApi.fetchSponsorshipsPage, path: '/sponsorships' },
    { fn: adminApi.fetchCertificatesPage, path: '/certificates' },
    { fn: adminApi.fetchMessagesPage, path: '/contributor-messages' },
    { fn: adminApi.fetchEvidencesPage, path: '/evidences' },
    { fn: adminApi.fetchInitiativesPage, path: '/initiatives' },
  ];

  for (const { fn, path } of pageFetchers) {
    setupMockFetch(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true, data: [], meta: { pagination: { page: 2, limit: 10 } } }),
    }));

    const result = await fn({ page: 2, limit: 10, search: 'test' });
    assert.equal(capturedRequests.length, 1);
    assert(
      capturedRequests[0].url.includes(path),
      `Expected URL ${capturedRequests[0].url} to contain ${path}`
    );
    assert(
      capturedRequests[0].url.includes('page=2'),
      `Expected URL ${capturedRequests[0].url} to contain page=2`
    );
    assert(
      capturedRequests[0].url.includes('limit=10'),
      `Expected URL ${capturedRequests[0].url} to contain limit=10`
    );
    assert(
      capturedRequests[0].url.includes('search=test'),
      `Expected URL ${capturedRequests[0].url} to contain search=test`
    );
    assert.equal(result.meta.pagination.page, 2);
    console.log(`  ✓ ${fn.name} routes to ${path} with params`);
  }

  // Test D: endpoint routing and parameter passing for all 7 Stats fetchers
  const statsFetchers = [
    { fn: adminApi.fetchDonationsStats, path: '/donations/stats' },
    { fn: adminApi.fetchDonorsStats, path: '/donors/stats' },
    { fn: adminApi.fetchSponsorshipsStats, path: '/sponsorships/stats' },
    { fn: adminApi.fetchCertificatesStats, path: '/certificates/stats' },
    { fn: adminApi.fetchMessagesStats, path: '/contributor-messages/stats' },
    { fn: adminApi.fetchEvidencesStats, path: '/evidences/stats' },
    { fn: adminApi.fetchInitiativesStats, path: '/initiatives/stats' },
  ];

  for (const { fn, path } of statsFetchers) {
    setupMockFetch(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true, data: { total: 42, metrics: {} } }),
    }));

    const result = await fn({ estado: 'ACTIVO' });
    assert.equal(capturedRequests.length, 1);
    assert(
      capturedRequests[0].url.includes(path),
      `Expected URL ${capturedRequests[0].url} to contain ${path}`
    );
    assert(
      capturedRequests[0].url.includes('estado=ACTIVO'),
      `Expected URL ${capturedRequests[0].url} to contain estado=ACTIVO`
    );
    assert.equal(result.data.total, 42);
    console.log(`  ✓ ${fn.name} routes to ${path} with filters`);
  }

  // Test E: Query string building edge cases (ignoring reserved keys: signal, token, headers)
  setupMockFetch(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => ({ success: true, data: [] }),
  }));

  const abortCtrl = new AbortController();
  await adminApi.fetchDonationsPage({
    page: 1,
    limit: 20,
    signal: abortCtrl.signal,
    token: 'secret-token-do-not-leak',
    headers: { 'X-Custom': 'test' },
    validParam: 'allowed',
    falsyZero: 0,
    falsyBool: false,
    emptyString: '',
    nullVal: null,
    undefVal: undefined,
  });

  const calledUrl = capturedRequests[0].url;
  assert(!calledUrl.includes('secret-token'), 'token key leaked into query string!');
  assert(!calledUrl.includes('signal='), 'signal key leaked into query string!');
  assert(!calledUrl.includes('headers='), 'headers key leaked into query string!');
  assert(calledUrl.includes('validParam=allowed'), 'validParam missing');
  assert(calledUrl.includes('falsyZero=0'), 'falsyZero=0 should be preserved');
  assert(calledUrl.includes('falsyBool=false'), 'falsyBool=false should be preserved');
  assert(!calledUrl.includes('emptyString='), 'emptyString should be omitted');
  assert(!calledUrl.includes('nullVal='), 'nullVal should be omitted');
  assert(!calledUrl.includes('undefVal='), 'undefVal should be omitted');
  console.log('  ✓ buildQueryString strictly excludes reserved keys (token, signal, headers) and preserves falsy values (0, false)');

  // Test F: AbortSignal propagation
  let receivedSignal = null;
  setupMockFetch(async (url, opts) => {
    receivedSignal = opts.signal;
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true, data: [] }),
    };
  });

  const testSignalCtrl = new AbortController();
  await adminApi.fetchDonorsPage({}, { signal: testSignalCtrl.signal });
  assert.equal(receivedSignal, testSignalCtrl.signal, 'signal was not forwarded to fetch');
  console.log('  ✓ AbortController signal correctly propagated to fetch');

  // Test G: Error handling when backend returns HTTP error or success: false
  setupMockFetch(async () => ({
    ok: false,
    status: 400,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => ({
      success: false,
      error: {
        message: 'Validación fallida',
        details: [{ field: 'page', message: 'La página debe ser mayor a 0' }],
      },
    }),
  }));

  await assert.rejects(
    async () => {
      await adminApi.fetchDonorsPage({ page: -1 });
    },
    (err) => {
      assert(err instanceof Error);
      assert.equal(err.status, 400);
      assert(err.message.includes('La página debe ser mayor a 0'));
      assert.equal(err.details.length, 1);
      return true;
    }
  );
  console.log('  ✓ Error handling formats validation details and sets error.status');

} finally {
  restoreFetch();
}

console.log('\n=== ALL TEST SUITE 1 ASSERTIONS PASSED ===\n');
