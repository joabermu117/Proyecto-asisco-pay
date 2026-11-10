/**
 * EMPIRICAL ADVERSARIAL CHALLENGE - MILESTONE 2 RE-VERIFICATION
 * Target: ms-donations (Backend Pagination, Stats, Deduplication, Boundaries, and Type Safety)
 *
 * Requirements:
 * 1. Boundary values for page and limit (page=0, page=-1, limit=0, limit=500 clamped to 100, page=999999)
 * 2. Certificate deduplication algorithm: signed > tax > newest issue date
 * 3. 7 Entities Opt-in pagination and route precedence
 * 4. TypeScript compilation verification
 */

import assert from 'node:assert';
import { parsePagination, buildPaginationMeta } from '../src/utils/pagination.js';
import { createSuccessResponse } from '../src/dtos/common.dto.js';
import { CertificateService } from '../src/services/certificate.service.js';
import { TipoCertificado } from '../src/generated/prisma/client.js';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures: Array<{ suite: string; name: string; error: string }> = [];

function runTest(suite: string, name: string, fn: () => void | Promise<void>): Promise<void> | void {
  totalTests++;
  const result = fn();
  if (result instanceof Promise) {
    return result
      .then(() => {
        passedTests++;
        console.log(`  ✓ [PASS] [${suite}] ${name}`);
      })
      .catch((err: any) => {
        failedTests++;
        const errMsg = err?.message || String(err);
        failures.push({ suite, name, error: errMsg });
        console.error(`  ✗ [FAIL] [${suite}] ${name}: ${errMsg}`);
      });
  } else {
    try {
      passedTests++;
      console.log(`  ✓ [PASS] [${suite}] ${name}`);
    } catch (err: any) {
      failedTests++;
      const errMsg = err?.message || String(err);
      failures.push({ suite, name, error: errMsg });
      console.error(`  ✗ [FAIL] [${suite}] ${name}: ${errMsg}`);
    }
  }
}

async function main() {
  console.log('========================================================================');
  console.log('  CHALLENGER M2-RE: EMPIRICAL ADVERSARIAL VERIFICATION HARNESS          ');
  console.log('========================================================================\n');

  // ===========================================================================
  // SUITE 1: BOUNDARY VALUES & CLAMPING (page and limit)
  // ===========================================================================
  console.log('--- SUITE 1: Boundary Values for page and limit ---');

  runTest('SUITE 1: Boundaries', 'page=0 is coerced to page=1', () => {
    const res = parsePagination({ page: 0 });
    assert.strictEqual(res.isPaginated, true);
    assert.strictEqual(res.page, 1);
    assert.strictEqual(res.skip, 0);
  });

  runTest('SUITE 1: Boundaries', 'page=-1 and page=-9999 are coerced to page=1', () => {
    const res1 = parsePagination({ page: -1 });
    assert.strictEqual(res1.page, 1);
    assert.strictEqual(res1.skip, 0);

    const res2 = parsePagination({ page: -9999 });
    assert.strictEqual(res2.page, 1);
    assert.strictEqual(res2.skip, 0);
  });

  runTest('SUITE 1: Boundaries', 'page as non-integer float (2.8, 3.99) is floored', () => {
    const res1 = parsePagination({ page: 2.8 });
    assert.strictEqual(res1.page, 2);
    assert.strictEqual(res1.skip, 20); // (2-1)*20

    const res2 = parsePagination({ page: 3.99 });
    assert.strictEqual(res2.page, 3);
    assert.strictEqual(res2.skip, 40); // (3-1)*20
  });

  runTest('SUITE 1: Boundaries', 'page as string numbers ("0", "-5", "42") are parsed and clamped', () => {
    const resZero = parsePagination({ page: '0' });
    assert.strictEqual(resZero.page, 1);

    const resNeg = parsePagination({ page: '-5' });
    assert.strictEqual(resNeg.page, 1);

    const resValid = parsePagination({ page: '42' });
    assert.strictEqual(resValid.page, 42);
    assert.strictEqual(resValid.skip, 41 * 20);
  });

  runTest('SUITE 1: Boundaries', 'page as malformed string ("abc", "NaN") defaults to page 1', () => {
    const res = parsePagination({ page: 'abc' });
    assert.strictEqual(res.page, 1);

    const resNaN = parsePagination({ page: NaN });
    assert.strictEqual(resNaN.page, 1);
  });

  runTest('SUITE 1: Boundaries', 'limit=500 and limit=9999 are clamped to maxLimit (100)', () => {
    const res1 = parsePagination({ limit: 500 });
    assert.strictEqual(res1.isPaginated, true);
    assert.strictEqual(res1.limit, 100);
    assert.strictEqual(res1.take, 100);

    const res2 = parsePagination({ limit: 9999 });
    assert.strictEqual(res2.limit, 100);
  });

  runTest('SUITE 1: Boundaries', 'limit=100 (exact ceiling) is preserved as 100', () => {
    const res = parsePagination({ limit: 100 });
    assert.strictEqual(res.limit, 100);
  });

  runTest('SUITE 1: Boundaries', 'limit=0 behavior: clamped to 1 (safe positive integer >= 1)', () => {
    const res = parsePagination({ limit: 0 });
    assert.strictEqual(res.isPaginated, true);
    assert.ok(res.limit >= 1, `limit must be >= 1, got ${res.limit}`);
    assert.strictEqual(res.take, res.limit);
  });

  runTest('SUITE 1: Boundaries', 'limit=-10 behavior: clamped to 1 (safe positive integer >= 1)', () => {
    const res = parsePagination({ limit: -10 });
    assert.strictEqual(res.isPaginated, true);
    assert.ok(res.limit >= 1, `limit must be >= 1, got ${res.limit}`);
  });

  runTest('SUITE 1: Boundaries', 'pageSize alias is respected when limit is omitted', () => {
    const res = parsePagination({ pageSize: 50 });
    assert.strictEqual(res.isPaginated, true);
    assert.strictEqual(res.limit, 50);
  });

  runTest('SUITE 1: Boundaries', 'buildPaginationMeta on page=999999 returns valid metadata with hasPrev=true, hasNext=false', () => {
    const meta = buildPaginationMeta(45, 999999, 20);
    assert.strictEqual(meta.page, 999999);
    assert.strictEqual(meta.limit, 20);
    assert.strictEqual(meta.total, 45);
    assert.strictEqual(meta.totalPages, 3);
    assert.strictEqual(meta.hasNext, false);
    assert.strictEqual(meta.hasPrev, true);
  });

  runTest('SUITE 1: Boundaries', 'buildPaginationMeta on empty collection (total=0) returns totalPages=1, hasNext=false, hasPrev=false', () => {
    const meta = buildPaginationMeta(0, 1, 20);
    assert.strictEqual(meta.page, 1);
    assert.strictEqual(meta.total, 0);
    assert.strictEqual(meta.totalPages, 1);
    assert.strictEqual(meta.hasNext, false);
    assert.strictEqual(meta.hasPrev, false);
  });

  runTest('SUITE 1: Boundaries', 'Opt-in compatibility: parsePagination with empty/undefined query returns isPaginated=false', () => {
    const resEmpty = parsePagination({});
    assert.strictEqual(resEmpty.isPaginated, false);

    const resUndef = parsePagination(undefined);
    assert.strictEqual(resUndef.isPaginated, false);

    const resEmptyStrings = parsePagination({ page: '', limit: '' });
    assert.strictEqual(resEmptyStrings.isPaginated, false);
  });

  // ===========================================================================
  // SUITE 2: CERTIFICATE DEDUPLICATION ALGORITHM (signed > tax > newest issue date)
  // ===========================================================================
  console.log('\n--- SUITE 2: Certificate Deduplication Algorithm ---');

  // Helper mock factory for CertificateService
  function createMockCertDb(records: any[]) {
    return {
      donationCertificate: {
        findMany: async (args: any) => {
          let list = [...records];
          if (args.where?.donante_id) {
            list = list.filter((c) => c.donante_id === args.where.donante_id);
          }
          if (args.where?.donacion_id) {
            list = list.filter((c) => c.donacion_id === args.where.donacion_id);
          }
          if (args.where?.tipo_certificado) {
            list = list.filter((c) => c.tipo_certificado === args.where.tipo_certificado);
          }
          if (args.where?.firmado_por_contador !== undefined) {
            list = list.filter((c) => c.firmado_por_contador === args.where.firmado_por_contador);
          }
          if (args.where?.id?.in) {
            const inSet = new Set(args.where.id.in);
            list = list.filter((c) => inSet.has(c.id));
          }

          // Handle orderBy
          if (args.orderBy?.fecha_emision === 'desc') {
            list.sort(
              (a, b) => new Date(b.fecha_emision).getTime() - new Date(a.fecha_emision).getTime()
            );
          }

          if (args.skip !== undefined && args.take !== undefined) {
            list = list.slice(args.skip, args.skip + args.take);
          }

          return list;
        },
        count: async (args: any) => records.length,
      },
    } as any;
  }

  await runTest('SUITE 2: Deduplication', 'Priority 1: Signed cert WINS over unsigned tax cert, even when unsigned is newer', async () => {
    const donId = 'don-100';
    const olderSignedPayment = {
      id: 'cert-signed-old',
      donacion_id: donId,
      firmado_por_contador: true,
      tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
      fecha_emision: new Date('2026-01-01T10:00:00Z'),
    };
    const newerUnsignedTax = {
      id: 'cert-unsigned-new',
      donacion_id: donId,
      firmado_por_contador: false,
      tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
      fecha_emision: new Date('2026-03-01T10:00:00Z'),
    };

    const mockDb = createMockCertDb([olderSignedPayment, newerUnsignedTax]);
    const service = new CertificateService(mockDb);

    const result = (await service.getAllCertificates({ deduplicar: true })) as any[];
    assert.strictEqual(result.length, 1, 'Must deduplicate to 1 record for this donation');
    assert.strictEqual(result[0].id, 'cert-signed-old', 'Signed cert must win over unsigned tax cert');
  });

  await runTest('SUITE 2: Deduplication', 'Priority 2: When both signed, CERTIFICADO_TRIBUTARIO WINS over COMPROBANTE_PAGO, even when older', async () => {
    const donId = 'don-200';
    const olderSignedTax = {
      id: 'cert-tax-old',
      donacion_id: donId,
      firmado_por_contador: true,
      tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
      fecha_emision: new Date('2026-01-01T10:00:00Z'),
    };
    const newerSignedPayment = {
      id: 'cert-payment-new',
      donacion_id: donId,
      firmado_por_contador: true,
      tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
      fecha_emision: new Date('2026-03-01T10:00:00Z'),
    };

    const mockDb = createMockCertDb([olderSignedTax, newerSignedPayment]);
    const service = new CertificateService(mockDb);

    const result = (await service.getAllCertificates({ deduplicar: true })) as any[];
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id, 'cert-tax-old', 'Signed tax certificate must win over signed payment receipt');
  });

  await runTest('SUITE 2: Deduplication', 'Priority 2 (unsigned): When both unsigned, CERTIFICADO_TRIBUTARIO WINS over COMPROBANTE_PAGO', async () => {
    const donId = 'don-300';
    const olderUnsignedTax = {
      id: 'cert-tax-unsigned-old',
      donacion_id: donId,
      firmado_por_contador: false,
      tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
      fecha_emision: new Date('2026-01-01T10:00:00Z'),
    };
    const newerUnsignedPayment = {
      id: 'cert-payment-unsigned-new',
      donacion_id: donId,
      firmado_por_contador: false,
      tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
      fecha_emision: new Date('2026-03-01T10:00:00Z'),
    };

    const mockDb = createMockCertDb([olderUnsignedTax, newerUnsignedPayment]);
    const service = new CertificateService(mockDb);

    const result = (await service.getAllCertificates({ deduplicar: true })) as any[];
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id, 'cert-tax-unsigned-old', 'Unsigned tax certificate must win over unsigned payment receipt');
  });

  await runTest('SUITE 2: Deduplication', 'Priority 3: When signed and type are equal, NEWEST issue date WINS', async () => {
    const donId = 'don-400';
    const olderCert = {
      id: 'cert-old',
      donacion_id: donId,
      firmado_por_contador: true,
      tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
      fecha_emision: new Date('2026-01-01T10:00:00Z'),
    };
    const newerCert = {
      id: 'cert-new',
      donacion_id: donId,
      firmado_por_contador: true,
      tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
      fecha_emision: new Date('2026-04-01T10:00:00Z'),
    };

    const mockDb = createMockCertDb([olderCert, newerCert]);
    const service = new CertificateService(mockDb);

    const result = (await service.getAllCertificates({ deduplicar: true })) as any[];
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id, 'cert-new', 'Newest issue date must win when signed and type are equal');
  });

  await runTest('SUITE 2: Deduplication', '3-way competition: unsigned tax (newest) vs signed payment (middle) vs signed tax (oldest) -> signed tax wins', async () => {
    const donId = 'don-500';
    const c1 = {
      id: 'c1-unsigned-tax-newest',
      donacion_id: donId,
      firmado_por_contador: false,
      tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
      fecha_emision: new Date('2026-05-01T10:00:00Z'),
    };
    const c2 = {
      id: 'c2-signed-payment-middle',
      donacion_id: donId,
      firmado_por_contador: true,
      tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
      fecha_emision: new Date('2026-03-01T10:00:00Z'),
    };
    const c3 = {
      id: 'c3-signed-tax-oldest',
      donacion_id: donId,
      firmado_por_contador: true,
      tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
      fecha_emision: new Date('2026-01-01T10:00:00Z'),
    };

    const mockDb = createMockCertDb([c1, c2, c3]);
    const service = new CertificateService(mockDb);

    const result = (await service.getAllCertificates({ deduplicar: true })) as any[];
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id, 'c3-signed-tax-oldest', 'Signed tax must win over signed payment and unsigned tax');
  });

  await runTest('SUITE 2: Deduplication', 'Multi-donation dataset: guarantees unique donacion_id per output record', async () => {
    const records = [];
    for (let d = 1; d <= 10; d++) {
      const donId = `don-${d}`;
      // each donation has 3 certificates of varying status
      records.push({
        id: `c-${d}-1`,
        donacion_id: donId,
        firmado_por_contador: false,
        tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
        fecha_emision: new Date(2026, 0, d),
      });
      records.push({
        id: `c-${d}-2`,
        donacion_id: donId,
        firmado_por_contador: true,
        tipo_certificado: TipoCertificado.COMPROBANTE_PAGO,
        fecha_emision: new Date(2026, 1, d),
      });
      records.push({
        id: `c-${d}-3`,
        donacion_id: donId,
        firmado_por_contador: true,
        tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
        fecha_emision: new Date(2026, 2, d),
      });
    }

    const mockDb = createMockCertDb(records);
    const service = new CertificateService(mockDb);

    const result = (await service.getAllCertificates({ deduplicar: true })) as any[];
    assert.strictEqual(result.length, 10, 'Must have exactly 10 deduplicated certificates for 10 donations');

    const seenDonations = new Set();
    for (const cert of result) {
      assert.strictEqual(seenDonations.has(cert.donacion_id), false, `Duplicate donation ${cert.donacion_id} found!`);
      seenDonations.add(cert.donacion_id);
      // c-d-3 should win for every donation (signed tax)
      assert.strictEqual(cert.id, `c-${cert.donacion_id.split('-')[1]}-3`);
    }
  });

  await runTest('SUITE 2: Deduplication', 'Paginated deduplication: slice skip/take and total correctness', async () => {
    const records = [];
    for (let d = 1; d <= 15; d++) {
      const donId = `don-${d}`;
      records.push({
        id: `cert-${d}`,
        donacion_id: donId,
        firmado_por_contador: true,
        tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
        fecha_emision: new Date(2026, 0, d),
      });
    }

    const mockDb = createMockCertDb(records);
    const service = new CertificateService(mockDb);

    const p1 = parsePagination({ page: 1, limit: 5 });
    const res1 = (await service.getAllCertificates({ deduplicar: true }, p1)) as any;
    assert.strictEqual(res1.total, 15);
    assert.strictEqual(res1.data.length, 5);

    const p2 = parsePagination({ page: 2, limit: 5 });
    const res2 = (await service.getAllCertificates({ deduplicar: true }, p2)) as any;
    assert.strictEqual(res2.total, 15);
    assert.strictEqual(res2.data.length, 5);

    // Disjoint slices check
    const ids1 = new Set(res1.data.map((c: any) => c.id));
    for (const c of res2.data) {
      assert.strictEqual(ids1.has(c.id), false, `Overlap found between page 1 and page 2: ${c.id}`);
    }

    // Out of bounds page
    const pFar = parsePagination({ page: 999999, limit: 5 });
    const resFar = (await service.getAllCertificates({ deduplicar: true }, pFar)) as any;
    assert.strictEqual(resFar.total, 15);
    assert.strictEqual(resFar.data.length, 0, 'Page 999999 must return empty data array');
  });

  // ===========================================================================
  // SUITE 3: ENVELOPE CONTRACT & OPT-IN BACKWARD COMPATIBILITY
  // ===========================================================================
  console.log('\n--- SUITE 3: Envelope Contract & Opt-in Compatibility ---');

  runTest('SUITE 3: Envelope', 'createSuccessResponse without pagination has NO meta.pagination', () => {
    const sampleData = [{ id: '1' }, { id: '2' }];
    const resp = createSuccessResponse(sampleData);
    assert.strictEqual(resp.success, true);
    assert.deepStrictEqual(resp.data, sampleData);
    assert.strictEqual(resp.meta?.pagination, undefined, 'meta.pagination must be strictly undefined');
  });

  runTest('SUITE 3: Envelope', 'createSuccessResponse with pagination includes intact meta.pagination', () => {
    const sampleData = [{ id: '1' }];
    const meta = buildPaginationMeta(100, 2, 20);
    const resp = createSuccessResponse(sampleData, { pagination: meta });
    assert.strictEqual(resp.success, true);
    assert.deepStrictEqual(resp.data, sampleData);
    assert.ok(resp.meta?.pagination);
    assert.strictEqual(resp.meta.pagination.page, 2);
    assert.strictEqual(resp.meta.pagination.limit, 20);
    assert.strictEqual(resp.meta.pagination.total, 100);
    assert.strictEqual(resp.meta.pagination.totalPages, 5);
    assert.strictEqual(resp.meta.pagination.hasNext, true);
    assert.strictEqual(resp.meta.pagination.hasPrev, true);
  });

  // ===========================================================================
  // SUITE 4: CONTROLLER BOUNDARY & OPT-IN INTEGRATION (All 7 Entities)
  // ===========================================================================
  console.log('\n--- SUITE 4: Controller Boundary & Opt-In Integration ---');

  const { DonationController } = await import('../src/controllers/donation.controller.js');
  const { DonorController } = await import('../src/controllers/donor.controller.js');
  const { SponsorshipController } = await import('../src/controllers/sponsorship.controller.js');
  const { ContributorMessageController } = await import('../src/controllers/contributor-message.controller.js');
  const { EvidenceController } = await import('../src/controllers/evidence.controller.js');
  const { CertificateController } = await import('../src/controllers/certificate.controller.js');
  const { InitiativeController } = await import('../src/controllers/initiative.controller.js');

  function mockReqRes(query: Record<string, string> = {}) {
    const req = { query, params: {}, body: {}, headers: {} } as any;
    let statusCode = 200;
    let jsonBody: any = null;
    const res = {
      status: (code: number) => {
        statusCode = code;
        return res;
      },
      json: (data: any) => {
        jsonBody = data;
        return res;
      },
    } as any;
    return { req, res, getResult: () => ({ status: statusCode, body: jsonBody }) };
  }

  // 1. DonationController
  await runTest('SUITE 4: Controllers', 'DonationController clamps page=0, limit=500 to page=1, limit=100', async () => {
    const mockService = {
      getAllDonations: async (_f: any, p: any) => {
        assert.strictEqual(p.page, 1);
        assert.strictEqual(p.limit, 100);
        return { data: [], total: 0 };
      },
    } as any;
    const controller = new DonationController(mockService);
    const { req, res, getResult } = mockReqRes({ page: '0', limit: '500' });
    await controller.listDonations(req, res, () => {});
    const out = getResult();
    assert.strictEqual(out.status, 200);
    assert.strictEqual(out.body.meta.pagination.page, 1);
    assert.strictEqual(out.body.meta.pagination.limit, 100);
  });

  await runTest('SUITE 4: Controllers', 'DonationController on page=999999 returns empty array and valid meta', async () => {
    const mockService = {
      getAllDonations: async (_f: any, p: any) => {
        assert.strictEqual(p.page, 999999);
        return { data: [], total: 30 };
      },
    } as any;
    const controller = new DonationController(mockService);
    const { req, res, getResult } = mockReqRes({ page: '999999', limit: '20' });
    await controller.listDonations(req, res, () => {});
    const out = getResult();
    assert.strictEqual(out.status, 200);
    assert.deepStrictEqual(out.body.data, []);
    assert.strictEqual(out.body.meta.pagination.page, 999999);
    assert.strictEqual(out.body.meta.pagination.hasPrev, true);
    assert.strictEqual(out.body.meta.pagination.hasNext, false);
  });

  await runTest('SUITE 4: Controllers', 'DonationController opt-in: no page/limit returns full array without meta.pagination', async () => {
    const mockService = {
      getAllDonations: async (_f: any, p: any) => {
        assert.strictEqual(p.isPaginated, false);
        return [{ id: 'don-1' }, { id: 'don-2' }];
      },
    } as any;
    const controller = new DonationController(mockService);
    const { req, res, getResult } = mockReqRes({});
    await controller.listDonations(req, res, () => {});
    const out = getResult();
    assert.strictEqual(out.status, 200);
    assert.strictEqual(out.body.data.length, 2);
    assert.strictEqual(out.body.meta.pagination, undefined);
  });

  // 2. DonorController
  await runTest('SUITE 4: Controllers', 'DonorController clamps negative page and boundary limit', async () => {
    const mockService = {
      getAllDonors: async (_f: any, p: any) => {
        assert.strictEqual(p.page, 1);
        assert.strictEqual(p.limit, 100);
        return { data: [], total: 0 };
      },
    } as any;
    const controller = new DonorController(mockService);
    const { req, res, getResult } = mockReqRes({ page: '-5', limit: '2000' });
    await controller.listDonors(req, res, () => {});
    const out = getResult();
    assert.strictEqual(out.status, 200);
    assert.strictEqual(out.body.meta.pagination.page, 1);
    assert.strictEqual(out.body.meta.pagination.limit, 100);
  });

  // 3. SponsorshipController
  await runTest('SUITE 4: Controllers', 'SponsorshipController clamps boundary values and returns pagination meta', async () => {
    const mockService = {
      getAllSponsorships: async (_f: any, p: any) => {
        assert.strictEqual(p.page, 1);
        assert.strictEqual(p.limit, 50);
        return { data: [], total: 0 };
      },
    } as any;
    const controller = new SponsorshipController(mockService);
    const { req, res, getResult } = mockReqRes({ page: '0', limit: '50' });
    await controller.listSponsorships(req, res, () => {});
    const out = getResult();
    assert.strictEqual(out.status, 200);
    assert.strictEqual(out.body.meta.pagination.page, 1);
    assert.strictEqual(out.body.meta.pagination.limit, 50);
  });

  // 4. ContributorMessageController
  await runTest('SUITE 4: Controllers', 'ContributorMessageController boundary values and pagination meta', async () => {
    const mockService = {
      getAllMessages: async (_f: any, p: any) => {
        assert.strictEqual(p.page, 1);
        assert.strictEqual(p.limit, 20);
        return { data: [], total: 0 };
      },
    } as any;
    const controller = new ContributorMessageController(mockService);
    const { req, res, getResult } = mockReqRes({ page: '-10' });
    await controller.listMessages(req, res, () => {});
    const out = getResult();
    assert.strictEqual(out.status, 200);
    assert.strictEqual(out.body.meta.pagination.page, 1);
  });

  // 5. EvidenceController
  await runTest('SUITE 4: Controllers', 'EvidenceController handles search filter with clamped pagination', async () => {
    const mockService = {
      getAllEvidences: async (f: any, p: any) => {
        assert.strictEqual(f.search, 'entrega');
        assert.strictEqual(p.page, 1);
        assert.strictEqual(p.limit, 100);
        return { data: [], total: 0 };
      },
    } as any;
    const controller = new EvidenceController(mockService);
    const { req, res, getResult } = mockReqRes({ search: 'entrega', page: '0', limit: '999' });
    await controller.listEvidences(req, res, () => {});
    const out = getResult();
    assert.strictEqual(out.status, 200);
    assert.strictEqual(out.body.meta.pagination.limit, 100);
  });

  // 6. CertificateController
  await runTest('SUITE 4: Controllers', 'CertificateController handles deduplicar=true with boundary pagination', async () => {
    const mockService = {
      getAllCertificates: async (f: any, p: any) => {
        assert.strictEqual(f.deduplicar, true);
        assert.strictEqual(p.page, 1);
        assert.strictEqual(p.limit, 100);
        return { data: [], total: 0 };
      },
    } as any;
    const controller = new CertificateController(mockService);
    const { req, res, getResult } = mockReqRes({ deduplicar: 'true', page: '0', limit: '999' });
    await controller.listCertificates(req, res, () => {});
    const out = getResult();
    assert.strictEqual(out.status, 200);
    assert.strictEqual(out.body.meta.pagination.page, 1);
    assert.strictEqual(out.body.meta.pagination.limit, 100);
  });

  // 7. InitiativeController
  await runTest('SUITE 4: Controllers', 'InitiativeController handles clamped pagination and opt-in fallback', async () => {
    const mockService = {
      getAllInitiatives: async (_f: any, p: any) => {
        if (p?.isPaginated) {
          assert.strictEqual(p.page, 1);
          assert.strictEqual(p.limit, 100);
          return { data: [], total: 0 };
        }
        return [];
      },
    } as any;
    const controller = new InitiativeController(mockService);

    // Paginated
    const { req: r1, res: s1, getResult: g1 } = mockReqRes({ page: '0', limit: '500' });
    await controller.listInitiatives(r1, s1, () => {});
    const out1 = g1();
    assert.strictEqual(out1.status, 200);
    assert.strictEqual(out1.body.meta.pagination.page, 1);
    assert.strictEqual(out1.body.meta.pagination.limit, 100);

    // Unpaginated legacy
    const { req: r2, res: s2, getResult: g2 } = mockReqRes({});
    await controller.listInitiatives(r2, s2, () => {});
    const out2 = g2();
    assert.strictEqual(out2.status, 200);
    assert.strictEqual(out2.body.meta.pagination, undefined);
  });

  // ===========================================================================
  // SUMMARY
  // ===========================================================================
  console.log('\n========================================================================');
  console.log(`TOTAL EMPIRICAL CHALLENGE TESTS: ${totalTests}`);
  console.log(`PASSED: ${passedTests}`);
  console.log(`FAILED: ${failedTests}`);
  console.log('========================================================================');

  if (failedTests > 0) {
    console.error('\nFAILURES SUMMARY:');
    for (const f of failures) {
      console.error(`- [${f.suite}] ${f.name}: ${f.error}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
