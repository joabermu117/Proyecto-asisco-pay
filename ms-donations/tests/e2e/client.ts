/**
 * Black-Box HTTP Client for E2E Tests
 */
import type { HttpResponse, TestContext } from './types.js';

export class HttpClient {
  constructor(private readonly ctx: TestContext) {}

  /**
   * Execute an HTTP GET request
   */
  async get<T = any>(
    path: string,
    headers: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>('GET', path, undefined, headers);
  }

  /**
   * Execute an HTTP POST request
   */
  async post<T = any>(
    path: string,
    body?: any,
    headers: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>('POST', path, body, headers);
  }

  /**
   * Core request dispatcher with opaque-box tracing and error handling
   */
  private async request<T>(
    method: string,
    path: string,
    body?: any,
    customHeaders: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    const url = `${this.ctx.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

    if (this.ctx.dryRun) {
      this.ctx.log(`[DRY-RUN] ${method} ${url}`);
      return this.mockResponse<T>(method, path, body);
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...customHeaders,
    };

    let serializedBody: string | undefined = undefined;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      serializedBody = typeof body === 'string' ? body : JSON.stringify(body);
    }

    const start = performance.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const response = await fetch(url, {
        method,
        headers,
        ...(serializedBody !== undefined ? { body: serializedBody } : {}),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const durationMs = Math.round(performance.now() - start);

      const rawText = await response.text();
      let parsedJson: any = null;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        parsedJson = null;
      }

      return {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: (parsedJson !== null ? parsedJson : rawText) as T,
        rawText,
        durationMs,
      };
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - start);
      throw new Error(
        `HTTP Request Failed [${method} ${url}]: ${err.message || String(err)} (${durationMs}ms)`
      );
    }
  }

  /**
   * Generates contract-compliant synthetic responses for dry-run verification
   */
  private mockResponse<T>(method: string, path: string, body?: any): HttpResponse<T> {
    const mockHeaders = new Headers({ 'content-type': 'application/json' });

    if (path.includes('/health')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: mockHeaders,
        body: { status: 'ok' } as T,
        rawText: '{"status":"ok"}',
        durationMs: 1,
      };
    }

    if (method === 'POST' && path.includes('/donations')) {
      if (!body || !body.donor || body.monto === 0 || body.monto < 0 || body.habeas_data !== true) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Validation failed' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const ref = `ASISCO-${body.tipo === 'EN_ESPECIE' ? 'ESP' : 'MON'}-${Date.now()}-A1B2C3`;
      return {
        status: 201,
        statusText: 'Created',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            donation: {
              id: 'mock-donation-id',
              referencia: ref,
              tipo: body.tipo,
              monto: body.tipo === 'EN_ESPECIE' ? null : body.monto,
              estado_transaccion: 'PENDIENTE',
            },
            checkout:
              body.tipo === 'MONETARIA'
                ? {
                    reference: ref,
                    amountInCents: body.monto * 100,
                    currency: 'COP',
                    signature: 'mock_signature_hash',
                    publicKey: 'pub_test_mock',
                  }
                : undefined,
          },
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    if (method === 'POST' && path.includes('/sponsorships')) {
      if (!body || !body.cuota_mensual || body.cuota_mensual <= 0 || body.dia_cobro < 1 || body.dia_cobro > 28) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid sponsorship' } } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }
      return {
        status: 201,
        statusText: 'Created',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            sponsorship: {
              id: 'mock-sponsorship-id',
              estado: 'ACTIVA',
              cuota_mensual: body.cuota_mensual,
              dia_cobro: body.dia_cobro,
            },
          },
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    if (method === 'POST' && path.includes('/webhooks')) {
      if (body?.signature?.checksum === 'invalid_checksum') {
        return {
          status: 401,
          statusText: 'Unauthorized',
          headers: mockHeaders,
          body: { success: false, error: { code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature' } } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }
      return {
        status: 200,
        statusText: 'OK',
        headers: mockHeaders,
        body: { success: true, message: 'Webhook processed' } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    return {
      status: 200,
      statusText: 'OK',
      headers: mockHeaders,
      body: { success: true } as T,
      rawText: '{"success":true}',
      durationMs: 1,
    };
  }
}

/**
 * Custom assertions for test steps
 */
export function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion Failed: ${message}`);
  }
}

export function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`Assertion Failed: ${message} (expected: ${expected}, received: ${actual})`);
  }
}

export function assertMatches(actual: string, pattern: RegExp, message: string): void {
  if (!pattern.test(actual)) {
    throw new Error(
      `Assertion Failed: ${message} (expected string to match ${pattern}, received "${actual}")`
    );
  }
}
