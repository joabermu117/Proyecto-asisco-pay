// ms-donations/tests/empirical_m1_challenger_p2.ts
/**
 * Empirical Challenge Verification Harness for Milestone 1 (M1)
 * Conducted by: challenger_m1_p_2
 */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parsePagination,
  buildPaginationMeta,
  type PaginationParams,
  type ParsedPagination,
  type PaginationMeta
} from '../src/utils/pagination.js';
import {
  createSuccessResponse,
  createErrorResponse,
  type ApiResponse
} from '../src/dtos/common.dto.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import * as Enums from '../src/generated/prisma/enums.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('========================================================================');
console.log('🚀 EMPIRICAL CHALLENGE HARNESS: MILESTONE 1 (challenger_m1_p_2)');
console.log('========================================================================\n');

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;

function check(title: string, fn: () => void) {
  totalChecks++;
  try {
    fn();
    passedChecks++;
    console.log(`  ✓ [CHALLENGE-PASS] ${title}`);
  } catch (err: any) {
    failedChecks++;
    console.error(`  ✗ [CHALLENGE-FAIL] ${title}:`, err.message || err);
  }
}

// -----------------------------------------------------------------------------
// SECTION 1: Schema Indexes Verification (8 Required Indexes)
// -----------------------------------------------------------------------------
console.log('>>> [1/5] Verifying 8 Required Indexes in schema.prisma');

const schemaPath = path.join(rootDir, 'prisma', 'schema.prisma');
const schemaText = fs.readFileSync(schemaPath, 'utf8');

const requiredModelIndexes: { model: string; indexPattern: RegExp; desc: string }[] = [
  { model: 'Donor', indexPattern: /model\s+Donor\s*\{[^}]*@@index\(\[createdAt\]\)/s, desc: 'Donor @@index([createdAt])' },
  { model: 'Donation', indexPattern: /model\s+Donation\s*\{[^}]*@@index\(\[createdAt\]\)/s, desc: 'Donation @@index([createdAt])' },
  { model: 'Donation', indexPattern: /model\s+Donation\s*\{[^}]*@@index\(\[tipo,\s*createdAt\]\)/s, desc: 'Donation @@index([tipo, createdAt])' },
  { model: 'Sponsorship', indexPattern: /model\s+Sponsorship\s*\{[^}]*@@index\(\[createdAt\]\)/s, desc: 'Sponsorship @@index([createdAt])' },
  { model: 'ContributorMessage', indexPattern: /model\s+ContributorMessage\s*\{[^}]*@@index\(\[createdAt\]\)/s, desc: 'ContributorMessage @@index([createdAt])' },
  { model: 'FundraisingInitiative', indexPattern: /model\s+FundraisingInitiative\s*\{[^}]*@@index\(\[createdAt\]\)/s, desc: 'FundraisingInitiative @@index([createdAt])' },
  { model: 'Evidence', indexPattern: /model\s+Evidence\s*\{[^}]*@@index\(\[fecha_registro\]\)/s, desc: 'Evidence @@index([fecha_registro])' },
  { model: 'DonationCertificate', indexPattern: /model\s+DonationCertificate\s*\{[^}]*@@index\(\[fecha_emision\]\)/s, desc: 'DonationCertificate @@index([fecha_emision])' }
];

for (const req of requiredModelIndexes) {
  check(`Index present: ${req.desc}`, () => {
    assert.ok(req.indexPattern.test(schemaText), `Index definition missing or misconfigured: ${req.desc}`);
  });
}

// -----------------------------------------------------------------------------
// SECTION 2: Migration SQL DDL Audit
// -----------------------------------------------------------------------------
console.log('\n>>> [2/5] Auditing Migration SQL DDL (20261110000000_add_pagination_indexes)');

const migrationPath = path.join(rootDir, 'prisma', 'migrations', '20261110000000_add_pagination_indexes', 'migration.sql');
const migrationSql = fs.readFileSync(migrationPath, 'utf8');

const requiredSqlStatements = [
  'CREATE INDEX "Donor_createdAt_idx" ON "Donor"("createdAt");',
  'CREATE INDEX "Donation_createdAt_idx" ON "Donation"("createdAt");',
  'CREATE INDEX "Donation_tipo_createdAt_idx" ON "Donation"("tipo", "createdAt");',
  'CREATE INDEX "Sponsorship_createdAt_idx" ON "Sponsorship"("createdAt");',
  'CREATE INDEX "ContributorMessage_createdAt_idx" ON "ContributorMessage"("createdAt");',
  'CREATE INDEX "FundraisingInitiative_createdAt_idx" ON "FundraisingInitiative"("createdAt");',
  'CREATE INDEX "Evidence_fecha_registro_idx" ON "Evidence"("fecha_registro");',
  'CREATE INDEX "DonationCertificate_fecha_emision_idx" ON "DonationCertificate"("fecha_emision");'
];

for (const stmt of requiredSqlStatements) {
  check(`Migration DDL contains statement: ${stmt.slice(0, 50)}...`, () => {
    assert.ok(migrationSql.includes(stmt), `Statement not found in migration.sql: ${stmt}`);
  });
}

check('Migration file does not drop or alter any destructive table objects', () => {
  assert.ok(!/DROP\s+/i.test(migrationSql), 'Migration must not DROP anything');
  assert.ok(!/ALTER\s+TABLE.*DROP/i.test(migrationSql), 'Migration must not drop columns');
  assert.ok(!/DELETE\s+FROM/i.test(migrationSql), 'Migration must not delete data');
});

// -----------------------------------------------------------------------------
// SECTION 3: Prisma Client Exports & Client Instantiation
// -----------------------------------------------------------------------------
console.log('\n>>> [3/5] Stress-Testing Prisma Client Generation & Delegates');

check('Prisma Client constructor is exported as function/class', () => {
  assert.strictEqual(typeof PrismaClient, 'function');
});

check('Prisma Client enums match schema specifications', () => {
  assert.ok(Enums.TipoPersona.NATURAL === 'NATURAL');
  assert.ok(Enums.TipoPersona.JURIDICA === 'JURIDICA');
  assert.ok(Enums.TipoDonacion.MONETARIA === 'MONETARIA');
  assert.ok(Enums.TipoDonacion.EN_ESPECIE === 'EN_ESPECIE');
  assert.ok(Enums.TipoDonacion.RECURRENTE_PADRINO === 'RECURRENTE_PADRINO');
  assert.ok(Enums.EstadoTransaccion.APROBADA === 'APROBADA');
  assert.ok(Enums.EstadoTransaccion.PENDIENTE === 'PENDIENTE');
  assert.ok(Enums.TipoCertificado.COMPROBANTE_PAGO === 'COMPROBANTE_PAGO');
  assert.ok(Enums.TipoCertificado.CERTIFICADO_TRIBUTARIO === 'CERTIFICADO_TRIBUTARIO');
});

// -----------------------------------------------------------------------------
// SECTION 4: Adversarial Testing on parsePagination & buildPaginationMeta
// -----------------------------------------------------------------------------
console.log('\n>>> [4/5] Adversarial Stress Testing on parsePagination & buildPaginationMeta');

// 4.1 Opt-in toggles
check('parsePagination() without args returns isPaginated: false', () => {
  const res = parsePagination();
  assert.strictEqual(res.isPaginated, false);
  assert.strictEqual(res.page, 1);
  assert.strictEqual(res.limit, 20);
  assert.strictEqual(res.skip, 0);
  assert.strictEqual(res.take, 20);
});

check('parsePagination({}) with empty object returns isPaginated: false', () => {
  const res = parsePagination({});
  assert.strictEqual(res.isPaginated, false);
});

check('parsePagination({ other: "test" }) returns isPaginated: false', () => {
  const res = parsePagination({ other: 'test' } as any);
  assert.strictEqual(res.isPaginated, false);
});

check('parsePagination with empty strings returns isPaginated: false', () => {
  const res = parsePagination({ page: '', limit: '', pageSize: '' });
  assert.strictEqual(res.isPaginated, false);
});

check('parsePagination with null values returns isPaginated: false', () => {
  const res = parsePagination({ page: null, limit: null });
  assert.strictEqual(res.isPaginated, false);
});

check('parsePagination with undefined values returns isPaginated: false', () => {
  const res = parsePagination({ page: undefined, limit: undefined });
  assert.strictEqual(res.isPaginated, false);
});

check('parsePagination opt-in triggered if page is present', () => {
  const res = parsePagination({ page: 1 });
  assert.strictEqual(res.isPaginated, true);
  assert.strictEqual(res.page, 1);
  assert.strictEqual(res.limit, 20);
});

check('parsePagination opt-in triggered if limit is present', () => {
  const res = parsePagination({ limit: 10 });
  assert.strictEqual(res.isPaginated, true);
  assert.strictEqual(res.page, 1);
  assert.strictEqual(res.limit, 10);
});

check('parsePagination opt-in triggered if pageSize alias is present', () => {
  const res = parsePagination({ pageSize: 15 });
  assert.strictEqual(res.isPaginated, true);
  assert.strictEqual(res.page, 1);
  assert.strictEqual(res.limit, 15);
});

// 4.2 Adversarial inputs & clamps
check('parsePagination clamps negative page and limit to 1', () => {
  const res = parsePagination({ page: -99, limit: -5 });
  assert.strictEqual(res.isPaginated, true);
  assert.strictEqual(res.page, 1);
  assert.strictEqual(res.limit, 1);
  assert.strictEqual(res.skip, 0);
  assert.strictEqual(res.take, 1);
});

check('parsePagination clamps zero page and limit to 1', () => {
  const res = parsePagination({ page: 0, limit: 0 });
  assert.strictEqual(res.isPaginated, true);
  assert.strictEqual(res.page, 1);
  assert.strictEqual(res.limit, 1);
});

check('parsePagination clamps limit exceeding maxLimit to 100', () => {
  const res = parsePagination({ page: 2, limit: 1000000 });
  assert.strictEqual(res.isPaginated, true);
  assert.strictEqual(res.page, 2);
  assert.strictEqual(res.limit, 100);
  assert.strictEqual(res.skip, 100);
  assert.strictEqual(res.take, 100);
});

check('parsePagination handles NaN and Infinity gracefully without breaking', () => {
  const res1 = parsePagination({ page: NaN, limit: NaN });
  assert.strictEqual(res1.page, 1);
  assert.strictEqual(res1.limit, 20);

  const res2 = parsePagination({ page: Infinity, limit: Infinity });
  assert.strictEqual(res2.page, 1);
  assert.strictEqual(res2.limit, 20);

  const res3 = parsePagination({ page: -Infinity, limit: -Infinity });
  assert.strictEqual(res3.page, 1);
  assert.strictEqual(res3.limit, 20);
});

check('parsePagination parses valid string representations and trims floats', () => {
  const res = parsePagination({ page: '  3.9  ', limit: '  25.7  ' });
  assert.strictEqual(res.page, 3);
  assert.strictEqual(res.limit, 25);
  assert.strictEqual(res.skip, 50); // (3-1) * 25
  assert.strictEqual(res.take, 25);
});

check('parsePagination falls back gracefully on hostile strings (SQLi, XSS, letters)', () => {
  const res = parsePagination({ page: "' OR '1'='1", limit: "<script>alert(1)</script>" });
  assert.strictEqual(res.isPaginated, true);
  assert.strictEqual(res.page, 1);
  assert.strictEqual(res.limit, 20);
});

// 4.3 buildPaginationMeta mathematical invariants
check('buildPaginationMeta with total = 0 produces totalPages = 1, hasNext = false, hasPrev = false', () => {
  const meta = buildPaginationMeta(0, 1, 20);
  assert.deepStrictEqual(meta, {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false
  });
});

check('buildPaginationMeta with total = 20, limit = 20 produces totalPages = 1', () => {
  const meta = buildPaginationMeta(20, 1, 20);
  assert.strictEqual(meta.totalPages, 1);
  assert.strictEqual(meta.hasNext, false);
  assert.strictEqual(meta.hasPrev, false);
});

check('buildPaginationMeta with total = 21, limit = 20 on page 1 produces totalPages = 2, hasNext = true', () => {
  const meta = buildPaginationMeta(21, 1, 20);
  assert.strictEqual(meta.totalPages, 2);
  assert.strictEqual(meta.hasNext, true);
  assert.strictEqual(meta.hasPrev, false);
});

check('buildPaginationMeta with total = 21, limit = 20 on page 2 produces totalPages = 2, hasPrev = true', () => {
  const meta = buildPaginationMeta(21, 2, 20);
  assert.strictEqual(meta.totalPages, 2);
  assert.strictEqual(meta.hasNext, false);
  assert.strictEqual(meta.hasPrev, true);
});

check('buildPaginationMeta protects against division by zero (limit = 0)', () => {
  const meta = buildPaginationMeta(50, 1, 0);
  assert.ok(Number.isFinite(meta.totalPages));
  assert.strictEqual(meta.limit, 1);
  assert.strictEqual(meta.totalPages, 50);
});

check('buildPaginationMeta protects against negative total or negative page', () => {
  const meta = buildPaginationMeta(-10, -5, -20);
  assert.strictEqual(meta.total, 0);
  assert.strictEqual(meta.page, 1);
  assert.strictEqual(meta.limit, 1);
  assert.strictEqual(meta.totalPages, 1);
  assert.strictEqual(meta.hasNext, false);
  assert.strictEqual(meta.hasPrev, false);
});

// -----------------------------------------------------------------------------
// SECTION 5: Response Envelope & Backward Compatibility
// -----------------------------------------------------------------------------
console.log('\n>>> [5/5] Checking createSuccessResponse & Serialization');

check('createSuccessResponse without meta has NO pagination key (strict backward compatibility)', () => {
  const response = createSuccessResponse([{ id: '1' }]);
  assert.strictEqual(response.success, true);
  assert.deepStrictEqual(response.data, [{ id: '1' }]);
  assert.ok(response.meta?.timestamp);
  assert.strictEqual(response.meta.requestId, undefined);
  assert.strictEqual(response.meta.pagination, undefined);

  // Assert JSON serialization leaves no trace of pagination
  const jsonStr = JSON.stringify(response);
  assert.ok(!jsonStr.includes('"pagination"'), 'JSON serialization must not include pagination key when omitted');
  assert.ok(!jsonStr.includes('"requestId"'), 'JSON serialization must not include requestId key when omitted');
});

check('createSuccessResponse with requestId only preserves backward compatibility', () => {
  const response = createSuccessResponse(['data'], { requestId: 'req-456' });
  assert.strictEqual(response.meta?.requestId, 'req-456');
  assert.strictEqual(response.meta?.pagination, undefined);
  const jsonStr = JSON.stringify(response);
  assert.ok(!jsonStr.includes('"pagination"'), 'JSON must not have pagination property');
});

check('createSuccessResponse with pagination includes metadata cleanly', () => {
  const pagMeta: PaginationMeta = {
    page: 2,
    limit: 10,
    total: 35,
    totalPages: 4,
    hasNext: true,
    hasPrev: true
  };
  const response = createSuccessResponse(['item1', 'item2'], { requestId: 'req-789', pagination: pagMeta });
  assert.strictEqual(response.meta?.requestId, 'req-789');
  assert.deepStrictEqual(response.meta?.pagination, pagMeta);
  const parsed = JSON.parse(JSON.stringify(response));
  assert.deepStrictEqual(parsed.meta.pagination, pagMeta);
});

// -----------------------------------------------------------------------------
// FINAL REPORT
// -----------------------------------------------------------------------------
console.log('\n========================================================================');
console.log(`TOTAL EMPIRICAL CHALLENGE CHECKS: ${totalChecks}`);
console.log(`PASSED: ${passedChecks}`);
console.log(`FAILED: ${failedChecks}`);
console.log('========================================================================\n');

if (failedChecks > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
