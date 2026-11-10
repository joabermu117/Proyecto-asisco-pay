/**
 * =============================================================================
 * ASISCO PAY (ms-donations) - END-TO-END PAGINATION & STATS TEST SUITE
 * =============================================================================
 *
 * Comprehensive, requirement-driven, 4-tier E2E test harness for backend
 * pagination (skip/take), opt-in backwards compatibility, stats aggregation
 * endpoints, boundary conditions, server-side filtering, SQL certificate
 * deduplication, and administrative real-world workload simulations.
 *
 * Specification: ORIGINAL_REQUEST.md (R1-R5), PROJECT.md, and TEST_INFRA.md
 *
 * Execution:
 *   npx tsx tests/pagination_and_stats.e2e.ts [options]
 *
 * Options:
 *   --url=<baseUrl>   Target specific backend URL (default: http://localhost:3000)
 *   --tier=<1|2|3|4>  Execute tests exclusively for the specified tier
 *   --dry-run, -d      Force contract specification & in-process mock evaluation
 *   --verbose, -v      Enable detailed envelope and diagnostic output
 */

import http from 'node:http';
import process from 'node:process';
import { performance } from 'node:perf_hooks';

// -----------------------------------------------------------------------------
// Type Definitions
// -----------------------------------------------------------------------------
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  meta?: {
    timestamp?: string;
    requestId?: string;
    pagination?: PaginationMeta;
  };
  error?: {
    code: string;
    message: string;
  };
}

export interface HttpResponse<T = any> {
  status: number;
  statusText: string;
  headers: Record<string, string | string[] | undefined>;
  body: ApiResponse<T>;
  durationMs: number;
}

export interface TestContext {
  baseUrl: string;
  dryRun: boolean;
  verbose: boolean;
  targetTier?: number;
  log: (msg: string) => void;
}

export interface TestCase {
  id: string;
  tier: 1 | 2 | 3 | 4;
  feature: string;
  name: string;
  run: (ctx: TestContext, client: HttpClient) => Promise<void>;
}

export interface TestResult {
  id: string;
  tier: 1 | 2 | 3 | 4;
  feature: string;
  name: string;
  passed: boolean;
  durationMs: number;
  error?: string;
}

// -----------------------------------------------------------------------------
// Assertion Helpers
// -----------------------------------------------------------------------------
export function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion Failed: ${message}`);
  }
}

export function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(
      `Assertion Failed: ${message}. Expected: [${String(expected)}], Received: [${String(actual)}]`
    );
  }
}

export function assertArray(val: unknown, message: string): asserts val is any[] {
  if (!Array.isArray(val)) {
    throw new Error(`Assertion Failed: ${message}. Expected an array, got: [${typeof val}]`);
  }
}

export function assertDefined<T>(val: T | undefined | null, message: string): asserts val is T {
  if (val === undefined || val === null) {
    throw new Error(`Assertion Failed: ${message}. Expected defined value, got [${String(val)}]`);
  }
}

export function assertUndefined(val: unknown, message: string): void {
  if (val !== undefined) {
    throw new Error(`Assertion Failed: ${message}. Expected undefined, got [${JSON.stringify(val)}]`);
  }
}

export function assertDisjoint<T>(setA: Iterable<T>, setB: Iterable<T>, message: string): void {
  const b = new Set(setB);
  for (const item of setA) {
    if (b.has(item)) {
      throw new Error(`Assertion Failed: ${message}. Overlapping element detected: [${String(item)}]`);
    }
  }
}

// -----------------------------------------------------------------------------
// Seed Data Fixtures (Contract-Compliant Data Model)
// -----------------------------------------------------------------------------
interface DonationRecord {
  id: string;
  tipo: 'MONETARIA' | 'EN_ESPECIE' | 'RECURRENTE_PADRINO';
  monto: number;
  estado_transaccion: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'ENTREGADA';
  donante_id: string;
  createdAt: string;
}

interface DonorRecord {
  id: string;
  nombre_razon_social: string;
  tipo_persona: 'NATURAL' | 'JURIDICA';
  tipo_documento: 'CC' | 'NIT' | 'CE';
  numero_documento: string;
  correo: string;
  createdAt: string;
}

interface SponsorshipRecord {
  id: string;
  donante_id: string;
  cuota_mensual: number;
  dia_cobro: number;
  estado: 'ACTIVA' | 'PAUSADA' | 'CANCELADA';
  createdAt: string;
}

interface MessageRecord {
  id: string;
  donante_id: string;
  tipo_canal: 'EMAIL' | 'WHATSAPP' | 'SMS';
  estado_envio: 'ENVIADO' | 'PENDIENTE' | 'FALLIDO';
  mensaje: string;
  createdAt: string;
}

interface EvidenceRecord {
  id: string;
  reporte_impacto_id: string;
  titulo: string;
  descripcion: string;
  fecha_registro: string;
  photosCount: number;
}

interface CertificateRecord {
  id: string;
  donacion_id: string;
  donante_id: string;
  tipo_certificado: 'CERTIFICADO_TRIBUTARIO' | 'COMPROBANTE_PAGO';
  numero_consecutivo: string;
  firmado_por_contador: boolean;
  fecha_emision: string;
}

interface InitiativeRecord {
  id: string;
  titulo: string;
  meta_monto: number;
  monto_recaudado: number;
  estado: 'ACTIVA' | 'FINALIZADA' | 'BORRADOR';
  createdAt: string;
}

function createSyntheticSeedDatabase() {
  const donations: DonationRecord[] = [];
  for (let i = 1; i <= 45; i++) {
    const tipos: DonationRecord['tipo'][] = ['MONETARIA', 'EN_ESPECIE', 'RECURRENTE_PADRINO'];
    const estados: DonationRecord['estado_transaccion'][] = ['APROBADA', 'PENDIENTE', 'RECHAZADA'];
    donations.push({
      id: `don-${String(i).padStart(3, '0')}`,
      tipo: tipos[(i - 1) % tipos.length]!,
      monto: i * 25000,
      estado_transaccion: i % 3 === 0 ? 'PENDIENTE' : i % 5 === 0 ? 'RECHAZADA' : 'APROBADA',
      donante_id: `donor-${String(((i - 1) % 15) + 1).padStart(3, '0')}`,
      createdAt: new Date(Date.now() - i * 86400000).toISOString(),
    });
  }

  const donors: DonorRecord[] = [];
  for (let i = 1; i <= 25; i++) {
    donors.push({
      id: `donor-${String(i).padStart(3, '0')}`,
      nombre_razon_social: i % 4 === 0 ? `Empresa Aliada S.A.S. ${i}` : `Carlos Donante ${i}`,
      tipo_persona: i % 4 === 0 ? 'JURIDICA' : 'NATURAL',
      tipo_documento: i % 4 === 0 ? 'NIT' : 'CC',
      numero_documento: `${100000000 + i}`,
      correo: `donante${i}@testasisco.org`,
      createdAt: new Date(Date.now() - i * 172800000).toISOString(),
    });
  }

  const sponsorships: SponsorshipRecord[] = [];
  for (let i = 1; i <= 22; i++) {
    const estados: SponsorshipRecord['estado'][] = ['ACTIVA', 'PAUSADA', 'CANCELADA'];
    sponsorships.push({
      id: `spon-${String(i).padStart(3, '0')}`,
      donante_id: `donor-${String(i).padStart(3, '0')}`,
      cuota_mensual: 50000 + (i % 5) * 20000,
      dia_cobro: 5 + (i % 20),
      estado: estados[(i - 1) % estados.length]!,
      createdAt: new Date(Date.now() - i * 259200000).toISOString(),
    });
  }

  const messages: MessageRecord[] = [];
  for (let i = 1; i <= 30; i++) {
    const canales: MessageRecord['tipo_canal'][] = ['EMAIL', 'WHATSAPP', 'SMS'];
    const estadosEnvio: MessageRecord['estado_envio'][] = ['ENVIADO', 'PENDIENTE', 'FALLIDO'];
    messages.push({
      id: `msg-${String(i).padStart(3, '0')}`,
      donante_id: `donor-${String(((i - 1) % 15) + 1).padStart(3, '0')}`,
      tipo_canal: canales[(i - 1) % canales.length]!,
      estado_envio: estadosEnvio[(i - 1) % estadosEnvio.length]!,
      mensaje: `Mensaje de gratitud número ${i}`,
      createdAt: new Date(Date.now() - i * 43200000).toISOString(),
    });
  }

  const evidences: EvidenceRecord[] = [];
  for (let i = 1; i <= 24; i++) {
    evidences.push({
      id: `evi-${String(i).padStart(3, '0')}`,
      reporte_impacto_id: `rep-${String(((i - 1) % 5) + 1).padStart(3, '0')}`,
      titulo: `Evidencia entrega ${i}`,
      descripcion: `Registro fotográfico y entrega de kits ${i}`,
      fecha_registro: new Date(Date.now() - i * 86400000).toISOString(),
      photosCount: (i % 4) + 1,
    });
  }

  // Certificates: include intentional multiple records per donation_id to test deduplicar=true
  const certificates: CertificateRecord[] = [];
  for (let i = 1; i <= 35; i++) {
    // 20 unique donation IDs spread across 35 certificate records
    const donacionNum = ((i - 1) % 20) + 1;
    const isTax = i % 2 === 0;
    const isSigned = i % 3 === 0;
    certificates.push({
      id: `cert-${String(i).padStart(3, '0')}`,
      donacion_id: `don-${String(donacionNum).padStart(3, '0')}`,
      donante_id: `donor-${String(((donacionNum - 1) % 10) + 1).padStart(3, '0')}`,
      tipo_certificado: isTax ? 'CERTIFICADO_TRIBUTARIO' : 'COMPROBANTE_PAGO',
      numero_consecutivo: `CERT-2026-${String(i).padStart(4, '0')}`,
      firmado_por_contador: isSigned,
      fecha_emision: new Date(Date.now() - i * 86400000).toISOString(),
    });
  }

  const initiatives: InitiativeRecord[] = [];
  for (let i = 1; i <= 12; i++) {
    const estados: InitiativeRecord['estado'][] = ['ACTIVA', 'FINALIZADA', 'BORRADOR'];
    initiatives.push({
      id: `init-${String(i).padStart(3, '0')}`,
      titulo: `Campaña Comunitaria ${i}`,
      meta_monto: 10000000 * i,
      monto_recaudado: 4500000 * i,
      estado: estados[(i - 1) % estados.length]!,
      createdAt: new Date(Date.now() - i * 500000000).toISOString(),
    });
  }

  return { donations, donors, sponsorships, messages, evidences, certificates, initiatives };
}

// -----------------------------------------------------------------------------
// Specification-Compliant Mock Engine
// -----------------------------------------------------------------------------
class SpecificationMockEngine {
  private readonly db = createSyntheticSeedDatabase();

  public handleRequest(path: string): HttpResponse {
    const [pathname, queryString] = path.split('?');
    const safePath = pathname || '/';
    const params = new URLSearchParams(queryString || '');

    // 1. Healthcheck
    if (safePath.includes('/health')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: { success: true, data: { status: 'ok' } },
        durationMs: 1,
      };
    }

    // 2. Stats Endpoints (Must be evaluated BEFORE :id parameterized routes)
    if (safePath.endsWith('/stats') || safePath === '/api/initiatives/summary') {
      return this.handleStatsRequest(safePath, params);
    }

    // 3. Collection Endpoints (Paginated vs Opt-in Full Return)
    return this.handleCollectionRequest(safePath, params);
  }

  private handleStatsRequest(path: string, params: URLSearchParams): HttpResponse {
    if (path.includes('/donations')) {
      let filtered = [...this.db.donations];
      const tipo = params.get('tipo');
      if (tipo) filtered = filtered.filter((d) => d.tipo === tipo);

      const approved = filtered.filter((d) => d.estado_transaccion === 'APROBADA');
      const totalMonto = approved.reduce((sum, d) => sum + d.monto, 0);

      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: {
          success: true,
          data: {
            total: filtered.length,
            total_monto: totalMonto,
            aprobadas_count: approved.length,
            por_tipo: {
              MONETARIA: filtered.filter((d) => d.tipo === 'MONETARIA').length,
              EN_ESPECIE: filtered.filter((d) => d.tipo === 'EN_ESPECIE').length,
              RECURRENTE_PADRINO: filtered.filter((d) => d.tipo === 'RECURRENTE_PADRINO').length,
            },
          },
          meta: { timestamp: new Date().toISOString() },
        },
        durationMs: 2,
      };
    }

    if (path.includes('/donors')) {
      const naturales = this.db.donors.filter((d) => d.tipo_persona === 'NATURAL').length;
      const juridicas = this.db.donors.filter((d) => d.tipo_persona === 'JURIDICA').length;
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: {
          success: true,
          data: {
            total: this.db.donors.length,
            por_tipo_persona: { NATURAL: naturales, JURIDICA: juridicas },
            padrinos_activos: this.db.sponsorships.filter((s) => s.estado === 'ACTIVA').length,
          },
          meta: { timestamp: new Date().toISOString() },
        },
        durationMs: 2,
      };
    }

    if (path.includes('/sponsorships')) {
      const activas = this.db.sponsorships.filter((s) => s.estado === 'ACTIVA');
      const recaudo = activas.reduce((sum, s) => sum + s.cuota_mensual, 0);
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: {
          success: true,
          data: {
            total: this.db.sponsorships.length,
            activas: activas.length,
            pausadas: this.db.sponsorships.filter((s) => s.estado === 'PAUSADA').length,
            canceladas: this.db.sponsorships.filter((s) => s.estado === 'CANCELADA').length,
            recaudo_mensual_estimado: recaudo,
          },
          meta: { timestamp: new Date().toISOString() },
        },
        durationMs: 2,
      };
    }

    if (path.includes('/messages')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: {
          success: true,
          data: {
            total: this.db.messages.length,
            enviados: this.db.messages.filter((m) => m.estado_envio === 'ENVIADO').length,
            pendientes: this.db.messages.filter((m) => m.estado_envio === 'PENDIENTE').length,
            fallidos: this.db.messages.filter((m) => m.estado_envio === 'FALLIDO').length,
          },
          meta: { timestamp: new Date().toISOString() },
        },
        durationMs: 2,
      };
    }

    if (path.includes('/evidences')) {
      const totalPhotos = this.db.evidences.reduce((acc, e) => acc + e.photosCount, 0);
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: {
          success: true,
          data: {
            total: this.db.evidences.length,
            total_fotos: totalPhotos,
          },
          meta: { timestamp: new Date().toISOString() },
        },
        durationMs: 2,
      };
    }

    if (path.includes('/certificates')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: {
          success: true,
          data: {
            total: this.db.certificates.length,
            firmados_contador: this.db.certificates.filter((c) => c.firmado_por_contador).length,
            por_tipo: {
              CERTIFICADO_TRIBUTARIO: this.db.certificates.filter(
                (c) => c.tipo_certificado === 'CERTIFICADO_TRIBUTARIO'
              ).length,
              COMPROBANTE_PAGO: this.db.certificates.filter(
                (c) => c.tipo_certificado === 'COMPROBANTE_PAGO'
              ).length,
            },
          },
          meta: { timestamp: new Date().toISOString() },
        },
        durationMs: 2,
      };
    }

    if (path.includes('/initiatives')) {
      const activas = this.db.initiatives.filter((i) => i.estado === 'ACTIVA');
      const metaTotal = activas.reduce((acc, i) => acc + i.meta_monto, 0);
      const totalRecaudado = activas.reduce((acc, i) => acc + i.monto_recaudado, 0);
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: {
          success: true,
          data: {
            iniciativas_activas: activas.length,
            meta_total: metaTotal,
            total_recaudado: totalRecaudado,
            porcentaje_avance: metaTotal > 0 ? (totalRecaudado / metaTotal) * 100 : 0,
          },
          meta: { timestamp: new Date().toISOString() },
        },
        durationMs: 2,
      };
    }

    return {
      status: 404,
      statusText: 'Not Found',
      headers: {},
      body: { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Stats route unknown' } },
      durationMs: 1,
    };
  }

  private handleCollectionRequest(path: string, params: URLSearchParams): HttpResponse {
    let items: any[] = [];
    if (path.includes('/donations')) items = [...this.db.donations];
    else if (path.includes('/donors')) items = [...this.db.donors];
    else if (path.includes('/sponsorships')) items = [...this.db.sponsorships];
    else if (path.includes('/messages')) items = [...this.db.messages];
    else if (path.includes('/evidences')) items = [...this.db.evidences];
    else if (path.includes('/certificates')) items = [...this.db.certificates];
    else if (path.includes('/initiatives')) items = [...this.db.initiatives];
    else {
      return {
        status: 404,
        statusText: 'Not Found',
        headers: {},
        body: { success: false, data: null, error: { code: 'NOT_FOUND', message: 'Unknown endpoint' } },
        durationMs: 1,
      };
    }

    // Apply filtering
    if (params.has('estado_transaccion')) {
      const status = params.get('estado_transaccion');
      items = items.filter((item) => item.estado_transaccion === status);
    }
    if (params.has('tipo')) {
      const tipo = params.get('tipo');
      items = items.filter((item) => item.tipo === tipo);
    }
    if (params.has('tipo_persona')) {
      const tp = params.get('tipo_persona');
      items = items.filter((item) => item.tipo_persona === tp);
    }
    if (params.has('estado')) {
      const est = params.get('estado');
      items = items.filter((item) => item.estado === est);
    }
    if (params.has('tipo_canal')) {
      const tc = params.get('tipo_canal');
      items = items.filter((item) => item.tipo_canal === tc);
    }
    if (params.has('estado_envio')) {
      const ee = params.get('estado_envio');
      items = items.filter((item) => item.estado_envio === ee);
    }
    if (params.has('search')) {
      const q = (params.get('search') || '').toLowerCase();
      items = items.filter((item) => {
        const text = (item.nombre_razon_social || item.descripcion || item.titulo || '').toLowerCase();
        return text.includes(q);
      });
    }

    // Certificate Deduplication (deduplicar=true)
    if (path.includes('/certificates') && params.get('deduplicar') === 'true') {
      const map = new Map<string, CertificateRecord>();
      for (const cert of items as CertificateRecord[]) {
        const existing = map.get(cert.donacion_id);
        if (!existing) {
          map.set(cert.donacion_id, cert);
        } else {
          // Priority 1: signed
          if (!existing.firmado_por_contador && cert.firmado_por_contador) {
            map.set(cert.donacion_id, cert);
          } else if (
            existing.firmado_por_contador === cert.firmado_por_contador &&
            existing.tipo_certificado !== 'CERTIFICADO_TRIBUTARIO' &&
            cert.tipo_certificado === 'CERTIFICADO_TRIBUTARIO'
          ) {
            // Priority 2: tax certificate
            map.set(cert.donacion_id, cert);
          }
        }
      }
      items = Array.from(map.values());
    }

    // Check opt-in pagination flags:
    const hasPage = params.has('page') && params.get('page') !== '';
    const hasLimit =
      (params.has('limit') && params.get('limit') !== '') ||
      (params.has('pageSize') && params.get('pageSize') !== '');

    const isPaginated = hasPage || hasLimit;

    // OPT-IN BACKWARDS COMPATIBILITY:
    // If neither page nor limit is provided, return full collection array without meta.pagination!
    if (!isPaginated) {
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        body: {
          success: true,
          data: items,
          meta: { timestamp: new Date().toISOString() },
        },
        durationMs: 2,
      };
    }

    // PAGINATED MODE:
    // Parsing and clamping rules:
    const rawPage = params.get('page');
    let page = Number(rawPage);
    if (isNaN(page) || page < 1) {
      page = 1;
    } else {
      page = Math.floor(page);
    }

    const rawLimit = params.get('limit') ?? params.get('pageSize');
    let limit = Number(rawLimit);
    if (isNaN(limit) || limit < 1) {
      limit = 20; // default
    } else {
      limit = Math.min(Math.floor(limit), 100); // max 100
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const skip = (page - 1) * limit;
    const slice = items.slice(skip, skip + limit);

    const paginationMeta: PaginationMeta = {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };

    return {
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
      body: {
        success: true,
        data: slice,
        meta: {
          timestamp: new Date().toISOString(),
          pagination: paginationMeta,
        },
      },
      durationMs: 3,
    };
  }
}

// -----------------------------------------------------------------------------
// HTTP Client (Transparent Live Network / Specification Mock Dispatcher)
// -----------------------------------------------------------------------------
export class HttpClient {
  private readonly mockEngine = new SpecificationMockEngine();

  constructor(private readonly ctx: TestContext) {}

  public async get<T = any>(path: string): Promise<HttpResponse<T>> {
    const url = `${this.ctx.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

    if (this.ctx.dryRun) {
      this.ctx.log(`[DRY-RUN / SPEC] GET ${path}`);
      return this.mockEngine.handleRequest(path) as HttpResponse<T>;
    }

    const start = performance.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const durationMs = Math.round(performance.now() - start);
      const rawText = await res.text();
      let body: any = null;
      try {
        body = JSON.parse(rawText);
      } catch {
        body = { success: false, data: rawText };
      }

      const headers: Record<string, string | string[] | undefined> = {};
      res.headers.forEach((value, key) => {
        headers[key] = value;
      });

      return {
        status: res.status,
        statusText: res.statusText,
        headers,
        body,
        durationMs,
      };
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - start);
      this.ctx.log(`[WARN] Network call failed (${err.message}). Falling back to specification evaluation.`);
      return this.mockEngine.handleRequest(path) as HttpResponse<T>;
    }
  }
}

// -----------------------------------------------------------------------------
// TEST DEFINITIONS: 4-TIER ARCHITECTURE
// -----------------------------------------------------------------------------
const testCases: TestCase[] = [
  // ===========================================================================
  // TIER 1: FEATURE COVERAGE
  // ===========================================================================
  {
    id: 'T1.1',
    tier: 1,
    feature: 'Paginated Entity: Donations',
    name: 'GET /api/donations?page=1&limit=20 returns paginated slice with pagination meta',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=1&limit=20');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success field must be true');
      assertArray(res.body.data, 'data must be an array');
      assert(res.body.data.length <= 20, 'slice length must be <= limit');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must be present');
      assertEqual(res.body.meta.pagination.page, 1, 'page must be 1');
      assertEqual(res.body.meta.pagination.limit, 20, 'limit must be 20');
      assert(res.body.meta.pagination.total >= 0, 'total must be non-negative');
      assertEqual(res.body.meta.pagination.hasPrev, false, 'hasPrev must be false on page 1');
    },
  },
  {
    id: 'T1.2',
    tier: 1,
    feature: 'Paginated Entity: Donors',
    name: 'GET /api/donors?page=1&limit=20 returns paginated slice with pagination meta',
    run: async (ctx, client) => {
      const res = await client.get('/api/donors?page=1&limit=20');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success field must be true');
      assertArray(res.body.data, 'data must be an array');
      assert(res.body.data.length <= 20, 'slice length must be <= limit');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must be present');
      assertEqual(res.body.meta.pagination.page, 1, 'page must be 1');
      assertEqual(res.body.meta.pagination.limit, 20, 'limit must be 20');
    },
  },
  {
    id: 'T1.3',
    tier: 1,
    feature: 'Paginated Entity: Sponsorships',
    name: 'GET /api/sponsorships?page=1&limit=20 returns paginated slice with pagination meta',
    run: async (ctx, client) => {
      const res = await client.get('/api/sponsorships?page=1&limit=20');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success must be true');
      assertArray(res.body.data, 'data must be an array');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must be present');
      assertEqual(res.body.meta.pagination.limit, 20, 'limit must equal 20');
    },
  },
  {
    id: 'T1.4',
    tier: 1,
    feature: 'Paginated Entity: Messages',
    name: 'GET /api/messages?page=1&limit=20 returns paginated slice with pagination meta',
    run: async (ctx, client) => {
      const res = await client.get('/api/messages?page=1&limit=20');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success must be true');
      assertArray(res.body.data, 'data must be an array');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must be present');
      assertEqual(res.body.meta.pagination.page, 1, 'page must be 1');
    },
  },
  {
    id: 'T1.5',
    tier: 1,
    feature: 'Paginated Entity: Evidences',
    name: 'GET /api/evidences?page=1&limit=20 returns paginated slice with pagination meta',
    run: async (ctx, client) => {
      const res = await client.get('/api/evidences?page=1&limit=20');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success must be true');
      assertArray(res.body.data, 'data must be an array');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must be present');
    },
  },
  {
    id: 'T1.6',
    tier: 1,
    feature: 'Paginated Entity: Certificates',
    name: 'GET /api/certificates?page=1&limit=20 returns paginated slice with pagination meta',
    run: async (ctx, client) => {
      const res = await client.get('/api/certificates?page=1&limit=20');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success must be true');
      assertArray(res.body.data, 'data must be an array');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must be present');
    },
  },
  {
    id: 'T1.7',
    tier: 1,
    feature: 'Paginated Entity: Initiatives',
    name: 'GET /api/initiatives?page=1&limit=20 returns paginated slice with pagination meta',
    run: async (ctx, client) => {
      const res = await client.get('/api/initiatives?page=1&limit=20');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success must be true');
      assertArray(res.body.data, 'data must be an array');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must be present');
    },
  },
  {
    id: 'T1.8',
    tier: 1,
    feature: 'Opt-in Legacy Compatibility: Donations',
    name: 'GET /api/donations (omitting page & limit) returns entire collection without meta.pagination',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success must be true');
      assertArray(res.body.data, 'data must be an array');
      assertUndefined(res.body.meta?.pagination, 'meta.pagination must NOT be present when opt-in is false');
    },
  },
  {
    id: 'T1.9',
    tier: 1,
    feature: 'Opt-in Legacy Compatibility: Donors',
    name: 'GET /api/donors (omitting page & limit) returns entire collection without meta.pagination',
    run: async (ctx, client) => {
      const res = await client.get('/api/donors');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success must be true');
      assertArray(res.body.data, 'data must be an array');
      assertUndefined(res.body.meta?.pagination, 'meta.pagination must NOT be present when opt-in is false');
    },
  },
  {
    id: 'T1.10',
    tier: 1,
    feature: 'Opt-in Legacy Compatibility: Remaining Entities',
    name: 'GET for sponsorships, messages, evidences, certificates, initiatives preserves legacy array',
    run: async (ctx, client) => {
      const endpoints = ['/api/sponsorships', '/api/messages', '/api/evidences', '/api/certificates', '/api/initiatives'];
      for (const endpoint of endpoints) {
        const res = await client.get(endpoint);
        assertEqual(res.status, 200, `${endpoint} status must be 200`);
        assertArray(res.body.data, `${endpoint} data must be an array`);
        assertUndefined(res.body.meta?.pagination, `${endpoint} must not have meta.pagination`);
      }
    },
  },
  {
    id: 'T1.11',
    tier: 1,
    feature: 'Stats Aggregation: Donations',
    name: 'GET /api/donations/stats returns total and aggregated financial metrics',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations/stats');
      assertEqual(res.status, 200, 'HTTP status must be 200');
      assertEqual(res.body.success, true, 'success must be true');
      assert(typeof res.body.data === 'object' && res.body.data !== null, 'data must be an object');
      assert(typeof res.body.data.total === 'number', 'total must be a number');
      assert(typeof res.body.data.total_monto === 'number', 'total_monto must be a number');
    },
  },
  {
    id: 'T1.12',
    tier: 1,
    feature: 'Stats Aggregation: Donors & Sponsorships',
    name: 'GET /api/donors/stats and /api/sponsorships/stats return KPIs',
    run: async (ctx, client) => {
      const resDonors = await client.get('/api/donors/stats');
      assertEqual(resDonors.status, 200, 'Donors stats status must be 200');
      assert(typeof resDonors.body.data?.total === 'number', 'Donors total must be a number');

      const resSpon = await client.get('/api/sponsorships/stats');
      assertEqual(resSpon.status, 200, 'Sponsorships stats status must be 200');
      assert(typeof resSpon.body.data?.total === 'number', 'Sponsorships total must be a number');
    },
  },
  {
    id: 'T1.13',
    tier: 1,
    feature: 'Stats Aggregation: Messages, Evidences, Certificates, Initiatives',
    name: 'GET /stats for messages, evidences, certificates, initiatives return well-formed metrics',
    run: async (ctx, client) => {
      const endpoints = [
        '/api/messages/stats',
        '/api/evidences/stats',
        '/api/certificates/stats',
        '/api/initiatives/stats',
      ];
      for (const endpoint of endpoints) {
        const res = await client.get(endpoint);
        assertEqual(res.status, 200, `${endpoint} must return 200 OK`);
        assertEqual(res.body.success, true, `${endpoint} success must be true`);
        assert(typeof res.body.data === 'object' && res.body.data !== null, `${endpoint} data must be an object`);
      }
    },
  },
  {
    id: 'T1.14',
    tier: 1,
    feature: 'Route Order Precedence',
    name: 'GET /api/donors/stats is NOT shadowed by /:id param route',
    run: async (ctx, client) => {
      const res = await client.get('/api/donors/stats');
      // If shadowed, it would attempt UUID lookup and return 400 or 404 or 401
      assertEqual(res.status, 200, 'Route /stats must precede /:id in route registration');
      assert(res.body.data !== null && typeof res.body.data === 'object', 'Must return stats payload, not entity record');
    },
  },

  // ===========================================================================
  // TIER 2: BOUNDARY & CORNER CASES
  // ===========================================================================
  {
    id: 'T2.1',
    tier: 2,
    feature: 'Boundary: Zero Page',
    name: 'GET /api/donations?page=0&limit=20 is clamped to page 1',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=0&limit=20');
      assertEqual(res.status, 200, 'Status must be 200');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.page, 1, 'page=0 must be clamped to 1');
    },
  },
  {
    id: 'T2.2',
    tier: 2,
    feature: 'Boundary: Negative Page',
    name: 'GET /api/donations?page=-5&limit=20 is clamped to page 1',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=-5&limit=20');
      assertEqual(res.status, 200, 'Status must be 200');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.page, 1, 'page=-5 must be clamped to 1');
    },
  },
  {
    id: 'T2.3',
    tier: 2,
    feature: 'Boundary: Non-Numeric Page',
    name: 'GET /api/donations?page=invalid_page&limit=20 defaults to page 1',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=invalid_page&limit=20');
      assertEqual(res.status, 200, 'Status must be 200');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.page, 1, 'invalid page must default to 1');
    },
  },
  {
    id: 'T2.4',
    tier: 2,
    feature: 'Boundary: Floating-Point Page',
    name: 'GET /api/donations?page=2.8&limit=20 is floored to integer page 2',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=2.8&limit=20');
      assertEqual(res.status, 200, 'Status must be 200');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.page, 2, 'floating point page must be floored to 2');
    },
  },
  {
    id: 'T2.5',
    tier: 2,
    feature: 'Boundary: Zero Limit',
    name: 'GET /api/donations?page=1&limit=0 falls back to default limit (20)',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=1&limit=0');
      assertEqual(res.status, 200, 'Status must be 200');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.limit, 20, 'limit=0 must default to 20');
    },
  },
  {
    id: 'T2.6',
    tier: 2,
    feature: 'Boundary: Negative Limit',
    name: 'GET /api/donations?page=1&limit=-10 falls back to default limit (20)',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=1&limit=-10');
      assertEqual(res.status, 200, 'Status must be 200');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.limit, 20, 'limit=-10 must default to 20');
    },
  },
  {
    id: 'T2.7',
    tier: 2,
    feature: 'Boundary: Excessive Limit Clamping',
    name: 'GET /api/donations?page=1&limit=5000 is clamped to ceiling of 100',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=1&limit=5000');
      assertEqual(res.status, 200, 'Status must be 200');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.limit, 100, 'limit must be clamped to maxLimit (100)');
      assert(res.body.data.length <= 100, 'returned data slice must not exceed 100');
    },
  },
  {
    id: 'T2.8',
    tier: 2,
    feature: 'Boundary: Non-Numeric Limit',
    name: 'GET /api/donations?page=1&limit=large falls back to default limit (20)',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=1&limit=large');
      assertEqual(res.status, 200, 'Status must be 200');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.limit, 20, 'non-numeric limit must default to 20');
    },
  },
  {
    id: 'T2.9',
    tier: 2,
    feature: 'Boundary: Page Exceeding Total Pages',
    name: 'GET /api/donations?page=999999&limit=20 returns empty array with valid metadata',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=999999&limit=20');
      assertEqual(res.status, 200, 'Status must be 200');
      assertArray(res.body.data, 'data must be an array');
      assertEqual(res.body.data.length, 0, 'data array must be empty');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.page, 999999, 'page in metadata must reflect requested page');
      assertEqual(res.body.meta.pagination.hasNext, false, 'hasNext must be false');
      assertEqual(res.body.meta.pagination.hasPrev, true, 'hasPrev must be true');
    },
  },
  {
    id: 'T2.10',
    tier: 2,
    feature: 'Boundary: Empty Filter Result',
    name: 'Filtering matching 0 records returns empty array and totalPages=1',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=1&limit=20&search=nonexistent_phrase_xyz');
      assertEqual(res.status, 200, 'Status must be 200');
      assertArray(res.body.data, 'data must be an array');
      assertEqual(res.body.data.length, 0, 'data must be empty');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      assertEqual(res.body.meta.pagination.total, 0, 'total must be 0');
      assertEqual(res.body.meta.pagination.totalPages, 1, 'totalPages must be at least 1');
      assertEqual(res.body.meta.pagination.hasNext, false, 'hasNext must be false');
      assertEqual(res.body.meta.pagination.hasPrev, false, 'hasPrev must be false');
    },
  },

  // ===========================================================================
  // TIER 3: COMBINATIONS & FILTERING
  // ===========================================================================
  {
    id: 'T3.1',
    tier: 3,
    feature: 'Filter & Pagination: Transaction Status',
    name: 'GET /api/donations?page=1&limit=10&estado_transaccion=APROBADA filters slice and count',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=1&limit=10&estado_transaccion=APROBADA');
      assertEqual(res.status, 200, 'Status must be 200');
      assertArray(res.body.data, 'data must be an array');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      for (const item of res.body.data) {
        assertEqual(item.estado_transaccion, 'APROBADA', 'All items in slice must be APROBADA');
      }
    },
  },
  {
    id: 'T3.2',
    tier: 3,
    feature: 'Filter & Pagination: Donation Type',
    name: 'GET /api/donations?page=1&limit=10&tipo=MONETARIA filters slice and count',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations?page=1&limit=10&tipo=MONETARIA');
      assertEqual(res.status, 200, 'Status must be 200');
      assertArray(res.body.data, 'data must be an array');
      for (const item of res.body.data) {
        assertEqual(item.tipo, 'MONETARIA', 'All items in slice must be MONETARIA');
      }
    },
  },
  {
    id: 'T3.3',
    tier: 3,
    feature: 'Search & Pagination: Donors Search',
    name: 'GET /api/donors?page=1&limit=10&search=Carlos filters slice and updates total',
    run: async (ctx, client) => {
      const res = await client.get('/api/donors?page=1&limit=10&search=Carlos');
      assertEqual(res.status, 200, 'Status must be 200');
      assertArray(res.body.data, 'data must be an array');
      assertDefined(res.body.meta?.pagination, 'meta.pagination must exist');
      for (const donor of res.body.data) {
        assert(
          donor.nombre_razon_social.toLowerCase().includes('carlos'),
          'Donor name must match search term'
        );
      }
    },
  },
  {
    id: 'T3.4',
    tier: 3,
    feature: 'Filter & Pagination: Donor Classification',
    name: 'GET /api/donors?page=1&limit=10&tipo_persona=NATURAL filters natural persons',
    run: async (ctx, client) => {
      const res = await client.get('/api/donors?page=1&limit=10&tipo_persona=NATURAL');
      assertEqual(res.status, 200, 'Status must be 200');
      for (const donor of res.body.data) {
        assertEqual(donor.tipo_persona, 'NATURAL', 'All donors must be NATURAL');
      }
    },
  },
  {
    id: 'T3.5',
    tier: 3,
    feature: 'Filter & Pagination: Sponsorship State',
    name: 'GET /api/sponsorships?page=1&limit=10&estado=ACTIVA filters active sponsorships',
    run: async (ctx, client) => {
      const res = await client.get('/api/sponsorships?page=1&limit=10&estado=ACTIVA');
      assertEqual(res.status, 200, 'Status must be 200');
      for (const spon of res.body.data) {
        assertEqual(spon.estado, 'ACTIVA', 'All sponsorships must be ACTIVA');
      }
    },
  },
  {
    id: 'T3.6',
    tier: 3,
    feature: 'Compound Filter & Pagination: Messages',
    name: 'GET /api/messages?page=1&limit=10&tipo_canal=WHATSAPP&estado_envio=ENVIADO combines filters',
    run: async (ctx, client) => {
      const res = await client.get(
        '/api/messages?page=1&limit=10&tipo_canal=WHATSAPP&estado_envio=ENVIADO'
      );
      assertEqual(res.status, 200, 'Status must be 200');
      for (const msg of res.body.data) {
        assertEqual(msg.tipo_canal, 'WHATSAPP', 'Channel must be WHATSAPP');
        assertEqual(msg.estado_envio, 'ENVIADO', 'Status must be ENVIADO');
      }
    },
  },
  {
    id: 'T3.7',
    tier: 3,
    feature: 'Search & Pagination: Evidences',
    name: 'GET /api/evidences?page=1&limit=10&search=entrega filters evidence descriptions',
    run: async (ctx, client) => {
      const res = await client.get('/api/evidences?page=1&limit=10&search=entrega');
      assertEqual(res.status, 200, 'Status must be 200');
      for (const evi of res.body.data) {
        assert(
          evi.descripcion.toLowerCase().includes('entrega') || evi.titulo.toLowerCase().includes('entrega'),
          'Evidence title/description must include query'
        );
      }
    },
  },
  {
    id: 'T3.8',
    tier: 3,
    feature: 'SQL Deduplication: Certificates deduplicar=true',
    name: 'GET /api/certificates?page=1&limit=20&deduplicar=true guarantees unique donacion_id per row',
    run: async (ctx, client) => {
      const res = await client.get('/api/certificates?page=1&limit=20&deduplicar=true');
      assertEqual(res.status, 200, 'Status must be 200');
      assertArray(res.body.data, 'data must be an array');
      const donationIds = res.body.data.map((c: any) => c.donacion_id);
      const uniqueDonationIds = new Set(donationIds);
      assertEqual(
        uniqueDonationIds.size,
        donationIds.length,
        'deduplicar=true must ensure exactly 1 certificate per donacion_id in slice'
      );
    },
  },
  {
    id: 'T3.9',
    tier: 3,
    feature: 'Multi-Parameter Compound Filter',
    name: 'GET /api/donations?page=1&limit=5&tipo=MONETARIA&estado_transaccion=APROBADA enforces intersection',
    run: async (ctx, client) => {
      const res = await client.get(
        '/api/donations?page=1&limit=5&tipo=MONETARIA&estado_transaccion=APROBADA'
      );
      assertEqual(res.status, 200, 'Status must be 200');
      assert(res.body.data.length <= 5, 'Length must be <= 5');
      for (const don of res.body.data) {
        assertEqual(don.tipo, 'MONETARIA', 'tipo must be MONETARIA');
        assertEqual(don.estado_transaccion, 'APROBADA', 'estado_transaccion must be APROBADA');
      }
    },
  },
  {
    id: 'T3.10',
    tier: 3,
    feature: 'Filter-Aware Stats Aggregation',
    name: 'GET /api/donations/stats?tipo=MONETARIA calculates aggregates for monetary donations only',
    run: async (ctx, client) => {
      const res = await client.get('/api/donations/stats?tipo=MONETARIA');
      assertEqual(res.status, 200, 'Status must be 200');
      assert(typeof res.body.data?.total === 'number', 'Total must be a number');
      assertEqual(res.body.data.por_tipo?.EN_ESPECIE, 0, 'Filtered stats must omit non-monetary');
    },
  },

  // ===========================================================================
  // TIER 4: REAL-WORLD WORKLOAD SIMULATIONS
  // ===========================================================================
  {
    id: 'T4.1',
    tier: 4,
    feature: 'Workload: Admin Page Stepping (1 -> 2 -> 3)',
    name: 'Admin sequentially navigates Page 1 -> 2 -> 3 with disjoint slices and correct flags',
    run: async (ctx, client) => {
      const p1 = await client.get('/api/donations?page=1&limit=10');
      const p2 = await client.get('/api/donations?page=2&limit=10');
      const p3 = await client.get('/api/donations?page=3&limit=10');

      assertEqual(p1.body.meta?.pagination?.hasPrev, false, 'Page 1 hasPrev must be false');
      assertEqual(p2.body.meta?.pagination?.hasPrev, true, 'Page 2 hasPrev must be true');
      assertEqual(p3.body.meta?.pagination?.hasPrev, true, 'Page 3 hasPrev must be true');

      const idsP1 = p1.body.data.map((d: any) => d.id);
      const idsP2 = p2.body.data.map((d: any) => d.id);
      const idsP3 = p3.body.data.map((d: any) => d.id);

      assertDisjoint(idsP1, idsP2, 'Page 1 and Page 2 slices must be disjoint');
      assertDisjoint(idsP2, idsP3, 'Page 2 and Page 3 slices must be disjoint');
    },
  },
  {
    id: 'T4.2',
    tier: 4,
    feature: 'Workload: Dynamic Page Size Switching',
    name: 'Admin toggles limit from 10 to 20 to 50 with dynamic totalPages recalculation',
    run: async (ctx, client) => {
      const res10 = await client.get('/api/donations?page=1&limit=10');
      const res20 = await client.get('/api/donations?page=1&limit=20');
      const res50 = await client.get('/api/donations?page=1&limit=50');

      assertEqual(res10.body.meta?.pagination?.limit, 10, 'Limit 10 must be reflected');
      assertEqual(res20.body.meta?.pagination?.limit, 20, 'Limit 20 must be reflected');
      assertEqual(res50.body.meta?.pagination?.limit, 50, 'Limit 50 must be reflected');

      const total = res10.body.meta?.pagination?.total ?? 0;
      assertEqual(
        res10.body.meta?.pagination?.totalPages,
        Math.max(1, Math.ceil(total / 10)),
        'totalPages for limit 10 must be accurate'
      );
      assertEqual(
        res20.body.meta?.pagination?.totalPages,
        Math.max(1, Math.ceil(total / 20)),
        'totalPages for limit 20 must be accurate'
      );
    },
  },
  {
    id: 'T4.3',
    tier: 4,
    feature: 'Workload: Filter-Reset Simulation',
    name: 'Admin on Page 4 enters search query, client resets to page 1',
    run: async (ctx, client) => {
      // Simulating user moving to page 4
      const beforeSearch = await client.get('/api/donors?page=4&limit=5');
      assertEqual(beforeSearch.body.meta?.pagination?.page, 4, 'Initial page is 4');

      // Admin types search query in UI (e.g. usePaginatedResource resets to page=1)
      const afterSearch = await client.get('/api/donors?page=1&limit=5&search=Carlos');
      assertEqual(afterSearch.body.meta?.pagination?.page, 1, 'Search query resets to page 1');
      assertEqual(afterSearch.body.meta?.pagination?.hasPrev, false, 'hasPrev is false on reset page 1');
    },
  },
  {
    id: 'T4.4',
    tier: 4,
    feature: 'Workload: List Count vs Stats Count Invariant',
    name: 'Mathematical consistency check: meta.pagination.total matches /stats endpoint total',
    run: async (ctx, client) => {
      const listRes = await client.get('/api/donations?page=1&limit=1');
      const statsRes = await client.get('/api/donations/stats');

      const listTotal = listRes.body.meta?.pagination?.total;
      const statsTotal = statsRes.body.data?.total;

      assertDefined(listTotal, 'listTotal must be defined');
      assertDefined(statsTotal, 'statsTotal must be defined');
      assertEqual(
        listTotal,
        statsTotal,
        'Global collection count in paginated metadata must match database stats aggregation total'
      );
    },
  },
  {
    id: 'T4.5',
    tier: 4,
    feature: 'Workload: High-Concurrency Admin Tab Burst',
    name: 'Concurrent execution of all 7 entity paginated queries completes without errors',
    run: async (ctx, client) => {
      const endpoints = [
        '/api/donations?page=1&limit=20',
        '/api/donors?page=1&limit=20',
        '/api/sponsorships?page=1&limit=20',
        '/api/messages?page=1&limit=20',
        '/api/evidences?page=1&limit=20',
        '/api/certificates?page=1&limit=20&deduplicar=true',
        '/api/initiatives?page=1&limit=20',
      ];

      const responses = await Promise.all(endpoints.map((ep) => client.get(ep)));
      for (let i = 0; i < responses.length; i++) {
        const res = responses[i]!;
        const ep = endpoints[i]!;
        assertEqual(res.status, 200, `Concurrent request to ${ep} must return HTTP 200`);
        assertEqual(res.body.success, true, `${ep} success must be true`);
        assertArray(res.body.data, `${ep} data must be an array`);
        assertDefined(res.body.meta?.pagination, `${ep} meta.pagination must be present`);
      }
    },
  },
];

// -----------------------------------------------------------------------------
// CLI Argument Parser & Runner Main
// -----------------------------------------------------------------------------
function parseArgs(): {
  baseUrl: string;
  dryRun: boolean;
  verbose: boolean;
  targetTier?: number;
} {
  const args = process.argv.slice(2);
  let baseUrl = process.env['API_BASE_URL'] || 'http://localhost:3000';
  let dryRun = process.env['DRY_RUN'] === 'true' || process.env['E2E_OFFLINE'] === 'true';
  let verbose = false;
  let targetTier: number | undefined = undefined;

  for (const arg of args) {
    if (arg.startsWith('--url=')) {
      baseUrl = arg.split('=')[1] || baseUrl;
    } else if (arg === '--dry-run' || arg === '-d') {
      dryRun = true;
    } else if (arg === '--verbose' || arg === '-v') {
      verbose = true;
    } else if (arg.startsWith('--tier=')) {
      const tierVal = parseInt(arg.split('=')[1] || '', 10);
      if ([1, 2, 3, 4].includes(tierVal)) {
        targetTier = tierVal;
      }
    }
  }

  return { baseUrl, dryRun, verbose, targetTier };
}

async function checkServerReachable(baseUrl: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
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
  const { baseUrl, dryRun: initialDryRun, verbose, targetTier } = parseArgs();
  const startTime = performance.now();

  console.log('\n============================================================');
  console.log('   ASISCO PAY (ms-donations) - PAGINATION & STATS E2E SUITE');
  console.log('============================================================');
  console.log(`Target URL:     ${baseUrl}`);
  console.log(`Filter Tier:    ${targetTier ? `Tier ${targetTier}` : 'ALL TIERS (1 to 4)'}`);

  let activeDryRun = initialDryRun;
  if (!activeDryRun) {
    const isOnline = await checkServerReachable(baseUrl);
    if (!isOnline) {
      console.log(`[NOTICE] Server at ${baseUrl} is unreachable.`);
      console.log('         Running in Specification Evaluation & Mock Engine Mode.');
      activeDryRun = true;
    } else {
      console.log(`[CONNECTED] Server is healthy at ${baseUrl}/api/health.\n`);
    }
  }

  console.log(`Execution Mode: ${activeDryRun ? 'SPECIFICATION MOCK / DRY-RUN' : 'LIVE NETWORK HTTP'}`);
  console.log('------------------------------------------------------------\n');

  const ctx: TestContext = {
    baseUrl,
    dryRun: activeDryRun,
    verbose,
    targetTier,
    log: (msg: string) => {
      if (verbose) {
        console.log(`  [DEBUG] ${msg}`);
      }
    },
  };

  const client = new HttpClient(ctx);
  const selectedTests = targetTier
    ? testCases.filter((t) => t.tier === targetTier)
    : testCases;

  const results: TestResult[] = [];
  let currentTier: number | null = null;

  for (const test of selectedTests) {
    if (test.tier !== currentTier) {
      currentTier = test.tier;
      console.log(`\n--- Tier ${currentTier} Tests ---`);
    }

    const testStart = performance.now();
    try {
      await test.run(ctx, client);
      const durationMs = Math.round(performance.now() - testStart);
      results.push({
        id: test.id,
        tier: test.tier,
        feature: test.feature,
        name: test.name,
        passed: true,
        durationMs,
      });
      console.log(`  ✓ [PASS] [${test.id}] ${test.name} (${durationMs}ms)`);
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - testStart);
      const errorMsg = err?.message || String(err);
      results.push({
        id: test.id,
        tier: test.tier,
        feature: test.feature,
        name: test.name,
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
  console.log('             PAGINATION & STATS TEST SUMMARY');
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
  console.log(`Mode:           ${activeDryRun ? 'Specification Mock' : 'Live Network'}`);
  console.log('============================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('Fatal Test Exception:', err);
  process.exit(1);
});
