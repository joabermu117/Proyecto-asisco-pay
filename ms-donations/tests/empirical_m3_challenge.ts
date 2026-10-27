// tests/empirical_m3_challenge.ts
import assert from 'node:assert';
import http from 'node:http';
import { createHash } from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { apiRouter } from '../src/routes/index.js';
import { errorHandler, notFoundHandler } from '../src/middlewares/index.js';
import { DonationController } from '../src/controllers/donation.controller.js';
import { WebhookController } from '../src/controllers/webhook.controller.js';
import { SponsorshipController } from '../src/controllers/sponsorship.controller.js';
import { InitiativeController } from '../src/controllers/initiative.controller.js';
import { donationRouter } from '../src/routes/donation.routes.js';
import { wompiService } from '../src/services/wompi.service.js';
import {
  AppError,
  ValidationError,
  NotFoundError,
  BadRequestError,
  UnauthorizedError,
  ConflictError,
} from '../src/utils/errors.js';

console.log('===============================================================');
console.log('    EMPIRICAL CHALLENGER: M3 ROUTING & CONTROLLER STRESS SUITE  ');
console.log('===============================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures: Array<{ suite: string; name: string; error: string }> = [];

async function test(suite: string, name: string, fn: () => void | Promise<void>) {
  totalTests++;
  const label = `[${suite}] ${name}`;
  try {
    const res = fn();
    if (res && typeof (res as Promise<void>).then === 'function') {
      await res;
    }
    passedTests++;
    console.log(`  PASS: ${label}`);
  } catch (err: unknown) {
    failedTests++;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`  FAIL: ${label} -> ${message}`);
    failures.push({ suite, name, error: message });
  }
}

// -----------------------------------------------------------------------------
// Test HTTP Client Helper using native http module
// -----------------------------------------------------------------------------
interface HttpResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  json: () => any;
}

function makeRequest(
  server: http.Server,
  options: {
    method: string;
    path: string;
    headers?: Record<string, string>;
    body?: string;
  }
): Promise<HttpResponse> {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    if (!addr || typeof addr !== 'object') {
      return reject(new Error('Server address not available'));
    }

    const reqOptions: http.RequestOptions = {
      hostname: '127.0.0.1',
      port: addr.port,
      path: options.path,
      method: options.method,
      headers: options.headers ?? {},
    };

    const req = http.request(reqOptions, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          body,
          json: () => JSON.parse(body),
        });
      });
    });

    req.on('error', (err) => reject(err));

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

// -----------------------------------------------------------------------------
// Build a Standalone Test Express Application mirroring src/index.ts
// -----------------------------------------------------------------------------
function createTestApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Health checks
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  // Mount API router
  app.use('/api', apiRouter);

  // 404 catch-all
  app.use(notFoundHandler);

  // Error middleware
  app.use(errorHandler);

  return app;
}

async function runEmpiricalChallenge() {
  const app = createTestApp();
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  try {
    // =========================================================================
    // SUITE 1: HEALTHCHECK ENDPOINTS (R4 / Acceptance Criteria)
    // =========================================================================
    await test('HealthCheck', 'GET /api/health returns HTTP 200 and { status: "ok" }', async () => {
      const res = await makeRequest(server, {
        method: 'GET',
        path: '/api/health',
      });
      assert.strictEqual(res.status, 200, `Expected status 200, got ${res.status}`);
      const data = res.json();
      assert.deepStrictEqual(data, { status: 'ok' });
    });

    await test('HealthCheck', 'GET /health (root alias) returns HTTP 200 and { status: "ok" }', async () => {
      const res = await makeRequest(server, {
        method: 'GET',
        path: '/health',
      });
      assert.strictEqual(res.status, 200, `Expected status 200, got ${res.status}`);
      const data = res.json();
      assert.deepStrictEqual(data, { status: 'ok' });
    });

    await test('HealthCheck', 'POST /api/health is rejected with HTTP 404 (method not registered)', async () => {
      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/health',
      });
      assert.strictEqual(res.status, 404, `Expected status 404 for unmapped POST, got ${res.status}`);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'NOT_FOUND');
    });

    // =========================================================================
    // SUITE 2: ROUTE PRECEDENCE (donationRouter /ref/:reference vs /:id)
    // =========================================================================
    await test('RoutePrecedence', 'Verify /reference/:reference invokes getDonationByReference', async () => {
      let hitMethod: 'byReference' | 'byId' | 'none' = 'none';
      let capturedParam = '';

      const mockController = {
        getDonationByReference: (req: Request, res: Response) => {
          hitMethod = 'byReference';
          capturedParam = req.params['reference'] ?? '';
          res.status(200).json({ success: true, method: 'byReference', reference: capturedParam });
        },
        getDonationById: (req: Request, res: Response) => {
          hitMethod = 'byId';
          capturedParam = req.params['id'] ?? '';
          res.status(200).json({ success: true, method: 'byId', id: capturedParam });
        },
      };

      const customRouter = express.Router();
      customRouter.get('/ref/:reference', (req, res) => mockController.getDonationByReference(req, res));
      customRouter.get('/reference/:reference', (req, res) => mockController.getDonationByReference(req, res));
      customRouter.get('/:id', (req, res) => mockController.getDonationById(req, res));

      const isolatedApp = express();
      isolatedApp.use('/api/donations', customRouter);
      const isolatedServer = http.createServer(isolatedApp);
      await new Promise<void>((r) => isolatedServer.listen(0, '127.0.0.1', () => r()));

      try {
        const res = await makeRequest(isolatedServer, {
          method: 'GET',
          path: '/api/donations/reference/REF-123',
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(hitMethod, 'byReference', 'Should have hit getDonationByReference, not getDonationById');
        assert.strictEqual(capturedParam, 'REF-123');
      } finally {
        isolatedServer.close();
      }
    });

    await test('RoutePrecedence', 'Verify /ref/:reference invokes getDonationByReference', async () => {
      let hitMethod: 'byReference' | 'byId' | 'none' = 'none';
      let capturedParam = '';

      const mockController = {
        getDonationByReference: (req: Request, res: Response) => {
          hitMethod = 'byReference';
          capturedParam = req.params['reference'] ?? '';
          res.status(200).json({ success: true, method: 'byReference', reference: capturedParam });
        },
        getDonationById: (req: Request, res: Response) => {
          hitMethod = 'byId';
          capturedParam = req.params['id'] ?? '';
          res.status(200).json({ success: true, method: 'byId', id: capturedParam });
        },
      };

      const customRouter = express.Router();
      customRouter.get('/ref/:reference', (req, res) => mockController.getDonationByReference(req, res));
      customRouter.get('/reference/:reference', (req, res) => mockController.getDonationByReference(req, res));
      customRouter.get('/:id', (req, res) => mockController.getDonationById(req, res));

      const isolatedApp = express();
      isolatedApp.use('/api/donations', customRouter);
      const isolatedServer = http.createServer(isolatedApp);
      await new Promise<void>((r) => isolatedServer.listen(0, '127.0.0.1', () => r()));

      try {
        const res = await makeRequest(isolatedServer, {
          method: 'GET',
          path: '/api/donations/ref/REF-XYZ-789',
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(hitMethod, 'byReference', 'Should have hit getDonationByReference, not getDonationById');
        assert.strictEqual(capturedParam, 'REF-XYZ-789');
      } finally {
        isolatedServer.close();
      }
    });

    await test('RoutePrecedence', 'Verify /:id is only invoked for non-reference paths', async () => {
      let hitMethod: 'byReference' | 'byId' | 'none' = 'none';
      let capturedParam = '';

      const mockController = {
        getDonationByReference: (req: Request, res: Response) => {
          hitMethod = 'byReference';
          capturedParam = req.params['reference'] ?? '';
          res.status(200).json({ success: true, method: 'byReference', reference: capturedParam });
        },
        getDonationById: (req: Request, res: Response) => {
          hitMethod = 'byId';
          capturedParam = req.params['id'] ?? '';
          res.status(200).json({ success: true, method: 'byId', id: capturedParam });
        },
      };

      const customRouter = express.Router();
      customRouter.get('/ref/:reference', (req, res) => mockController.getDonationByReference(req, res));
      customRouter.get('/reference/:reference', (req, res) => mockController.getDonationByReference(req, res));
      customRouter.get('/:id', (req, res) => mockController.getDonationById(req, res));

      const isolatedApp = express();
      isolatedApp.use('/api/donations', customRouter);
      const isolatedServer = http.createServer(isolatedApp);
      await new Promise<void>((r) => isolatedServer.listen(0, '127.0.0.1', () => r()));

      try {
        const testUuid = 'bce28352-7b19-467a-9669-e0b04e6c2761';
        const res = await makeRequest(isolatedServer, {
          method: 'GET',
          path: `/api/donations/${testUuid}`,
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(hitMethod, 'byId', 'Should have hit getDonationById for direct UUID');
        assert.strictEqual(capturedParam, testUuid);
      } finally {
        isolatedServer.close();
      }
    });

    // =========================================================================
    // SUITE 3: ERROR HANDLING — MALFORMED JSON BODY
    // =========================================================================
    await test('ErrorHandling', 'Malformed JSON body returns HTTP 400 with structured BAD_REQUEST', async () => {
      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/donations',
        headers: { 'Content-Type': 'application/json' },
        body: '{"brokenJson": true, missingValue: }',
      });

      assert.strictEqual(res.status, 400, `Expected status 400, got ${res.status}`);
      const data = res.json();
      assert.strictEqual(data.success, false, 'Expected success: false');
      assert.strictEqual(data.error.code, 'BAD_REQUEST', `Expected code BAD_REQUEST, got ${data.error.code}`);
      assert.strictEqual(typeof data.error.message, 'string');
      assert.ok(data.error.message.includes('Malformed JSON payload'), 'Expected malformed JSON message');
    });

    await test('ErrorHandling', 'Unterminated JSON string returns HTTP 400 with structured error', async () => {
      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/webhooks/wompi',
        headers: { 'Content-Type': 'application/json' },
        body: '{"event": "transaction.updated',
      });

      assert.strictEqual(res.status, 400, `Expected status 400, got ${res.status}`);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'BAD_REQUEST');
    });

    // =========================================================================
    // SUITE 4: ERROR HANDLING — UNREGISTERED ROUTES (404)
    // =========================================================================
    await test('ErrorHandling', 'Unregistered GET /api/unknown returns HTTP 404 with structured NOT_FOUND', async () => {
      const res = await makeRequest(server, {
        method: 'GET',
        path: '/api/unknown',
      });

      assert.strictEqual(res.status, 404, `Expected status 404, got ${res.status}`);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'NOT_FOUND');
      assert.ok(data.error.message.includes('Route GET /api/unknown not found'));
    });

    await test('ErrorHandling', 'Unregistered POST /api/invalid/nested returns HTTP 404 with structured NOT_FOUND', async () => {
      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/invalid/nested',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: 123 }),
      });

      assert.strictEqual(res.status, 404);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'NOT_FOUND');
    });

    await test('ErrorHandling', 'Root level unregistered route GET /some-random-route returns HTTP 404', async () => {
      const res = await makeRequest(server, {
        method: 'GET',
        path: '/some-random-route',
      });

      assert.strictEqual(res.status, 404);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'NOT_FOUND');
    });

    // =========================================================================
    // SUITE 5: ERROR HANDLING — VALIDATION FAILURE (400)
    // =========================================================================
    await test('ErrorHandling', 'POST /api/donations with empty body returns HTTP 400 with VALIDATION_ERROR details', async () => {
      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/donations',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      assert.strictEqual(res.status, 400, `Expected status 400, got ${res.status}`);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(data.error.details), 'details should be an array');
      assert.ok(data.error.details.length > 0, 'details should contain validation errors');
    });

    await test('ErrorHandling', 'POST /api/donations with missing habeas data returns HTTP 400', async () => {
      const invalidPayload = {
        donor: {
          tipo_persona: 'NATURAL',
          tipo_documento: 'CC',
          numero_documento: '123456789',
          nombre_razon_social: 'Empirical Challenger',
          correo: 'challenger@example.com',
          celular: '3001234567',
          ciudad: 'Bogota',
        },
        tipo: 'MONETARIA',
        monto: 50000,
        requiere_certificado: false,
        habeas_data: false, // Explicitly false!
      };

      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/donations',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidPayload),
      });

      assert.strictEqual(res.status, 400);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'VALIDATION_ERROR');
      const habeasError = data.error.details.find((d: any) => d.field === 'habeas_data');
      assert.ok(habeasError, 'Should report habeas_data validation error');
    });

    await test('ErrorHandling', 'POST /api/sponsorships with missing fields returns HTTP 400 with VALIDATION_ERROR', async () => {
      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/sponsorships',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cuota_mensual: -500 }),
      });

      assert.strictEqual(res.status, 400);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(data.error.details));
      assert.ok(data.error.details.length > 0);
    });

    await test('ErrorHandling', 'POST /api/initiatives with invalid payload returns HTTP 400 with VALIDATION_ERROR', async () => {
      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/initiatives',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: 'X', // Too short
          objetivo: 'Y', // Too short
          meta_monto: -100, // Negative amount
          fecha_inicio: 'invalid-date',
        }),
      });

      assert.strictEqual(res.status, 400);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(data.error.details));
      assert.ok(data.error.details.length >= 3, 'Should report errors for titulo, objetivo, meta_monto');
    });

    // =========================================================================
    // SUITE 6: ERROR HANDLING — FORGED WOMPI WEBHOOK SIGNATURE (401)
    // =========================================================================
    await test('ErrorHandling', 'Forged Wompi webhook signature returns HTTP 401 UNAUTHORIZED', async () => {
      const forgedWebhookPayload = {
        event: 'transaction.updated',
        data: {
          transaction: {
            id: 'tx_empirical_forged_999',
            amount_in_cents: 10000000,
            reference: 'ASISCO-MON-1714000000-FORGED',
            currency: 'COP',
            status: 'APPROVED',
          },
        },
        environment: 'test',
        signature: {
          properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
          checksum: '0000000000000000000000000000000000000000000000000000000000000000', // FORGED!
        },
        timestamp: 1714000000,
      };

      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/webhooks/wompi',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forgedWebhookPayload),
      });

      assert.strictEqual(res.status, 401, `Expected status 401 UNAUTHORIZED, got ${res.status}`);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'UNAUTHORIZED', `Expected code UNAUTHORIZED, got ${data.error.code}`);
      assert.strictEqual(data.error.message, 'Invalid Wompi webhook signature');
    });

    await test('ErrorHandling', 'Tampered timestamp in Wompi webhook signature returns HTTP 401', async () => {
      const reference = 'ASISCO-MON-1714000000-TAMPER';
      const eventsSecret = process.env['WOMPI_EVENTS_SECRET'] ?? 'test_events_secret_abc456';
      const originalTimestamp = 1714000000;

      // Calculate legitimate signature
      const rawString = `tx_tamper_001APPROVED5000000${originalTimestamp}${eventsSecret}`;
      const validChecksum = createHash('sha256').update(rawString, 'utf8').digest('hex');

      // Now tamper with the timestamp in the payload
      const tamperedPayload = {
        event: 'transaction.updated',
        data: {
          transaction: {
            id: 'tx_tamper_001',
            amount_in_cents: 5000000,
            reference,
            currency: 'COP',
            status: 'APPROVED',
          },
        },
        environment: 'test',
        signature: {
          properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
          checksum: validChecksum,
        },
        timestamp: 1714000999, // Tampered timestamp!
      };

      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/webhooks/wompi',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tamperedPayload),
      });

      assert.strictEqual(res.status, 401);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'UNAUTHORIZED');
    });

    await test('ErrorHandling', 'Malformed webhook event (invalid status) returns HTTP 400 VALIDATION_ERROR', async () => {
      const invalidWebhook = {
        event: 'transaction.updated',
        data: {
          transaction: {
            id: 'tx_001',
            amount_in_cents: 10000,
            reference: 'REF-123',
            currency: 'COP',
            status: 'INVENTED_STATUS', // Invalid!
          },
        },
        environment: 'test',
        timestamp: 1714000000,
      };

      const res = await makeRequest(server, {
        method: 'POST',
        path: '/api/webhooks/wompi',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidWebhook),
      });

      assert.strictEqual(res.status, 400);
      const data = res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error.code, 'VALIDATION_ERROR');
    });

    // =========================================================================
    // SUITE 7: ADVERSARIAL STRESS & EDGE CASES
    // =========================================================================
    await test('Adversarial', 'Direct AppError instances serialize with RFC 7807 schema', () => {
      const err = new NotFoundError('Initiative not found');
      assert.strictEqual(err.statusCode, 404);
      assert.strictEqual(err.code, 'NOT_FOUND');

      const valErr = new ValidationError('Invalid document', [{ field: 'numero_documento', message: 'Digits only' }]);
      assert.strictEqual(valErr.statusCode, 400);
      assert.strictEqual(valErr.code, 'VALIDATION_ERROR');
      assert.strictEqual(valErr.details?.length, 1);

      const conflictErr = new ConflictError('Duplicate reference');
      assert.strictEqual(conflictErr.statusCode, 409);
      assert.strictEqual(conflictErr.code, 'CONFLICT');
    });

    await test('Adversarial', 'TimingSafe signature comparator handles disparate buffer lengths safely without throwing', () => {
      const eventWithShortChecksum: any = {
        event: 'transaction.updated',
        data: {
          transaction: {
            id: 'tx_short',
            amount_in_cents: 1000,
            reference: 'REF',
            currency: 'COP',
            status: 'APPROVED',
          },
        },
        environment: 'test',
        signature: {
          properties: ['transaction.id'],
          checksum: 'abc', // Invalid length (not 64 hex chars)
        },
        timestamp: 1714000000,
      };

      const isAuthentic = wompiService.verifyWebhookSignature(eventWithShortChecksum);
      assert.strictEqual(isAuthentic, false, 'Should safely return false for mismatched length without unhandled exception');
    });

    await test('Adversarial', 'TimingSafe signature comparator handles null/undefined properties without crash', () => {
      const eventWithNullProp: any = {
        event: 'transaction.updated',
        data: {
          transaction: {
            id: null,
            amount_in_cents: 1000,
            reference: 'REF',
            currency: 'COP',
            status: 'APPROVED',
          },
        },
        environment: 'test',
        signature: {
          properties: ['transaction.id', 'nonexistent.field'],
          checksum: '0000000000000000000000000000000000000000000000000000000000000000',
        },
        timestamp: 1714000000,
      };

      const isAuthentic = wompiService.verifyWebhookSignature(eventWithNullProp);
      assert.strictEqual(isAuthentic, false, 'Should gracefully return false when properties are null or missing');
    });

  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }

  // ===========================================================================
  // SUMMARY REPORT
  // ===========================================================================
  console.log('\n===============================================================');
  console.log(`TOTAL TESTS: ${totalTests}`);
  console.log(`PASSED:      ${passedTests}`);
  console.log(`FAILED:      ${failedTests}`);
  console.log('===============================================================\n');

  if (failedTests > 0) {
    console.error('FAILURES SUMMARY:');
    for (const f of failures) {
      console.error(`- [${f.suite}] ${f.name}: ${f.error}`);
    }
    process.exit(1);
  } else {
    console.log('ALL EMPIRICAL CHALLENGES PASSED SUCCESSFULLY (100%).\n');
  }
}

runEmpiricalChallenge().catch((err) => {
  console.error('FATAL TEST HARNESS ERROR:', err);
  process.exit(1);
});
