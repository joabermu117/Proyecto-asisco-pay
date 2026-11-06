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
   * Execute an HTTP PATCH request
   */
  async patch<T = any>(
    path: string,
    body?: any,
    headers: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>('PATCH', path, body, headers);
  }

  /**
   * Execute an HTTP PUT request
   */
  async put<T = any>(
    path: string,
    body?: any,
    headers: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>('PUT', path, body, headers);
  }

  /**
   * Execute an HTTP DELETE request
   */
  async delete<T = any>(
    path: string,
    headers: Record<string, string> = {}
  ): Promise<HttpResponse<T>> {
    return this.request<T>('DELETE', path, undefined, headers);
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
      return this.mockResponse<T>(method, path, body, customHeaders);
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
  private mockResponse<T>(
    method: string,
    path: string,
    body?: any,
    customHeaders: Record<string, string> = {}
  ): HttpResponse<T> {
    const mockHeaders = new Headers({ 'content-type': 'application/json' });
    const authHeader = customHeaders['Authorization'] || customHeaders['authorization'];

    // 1. Health checks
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

    // 2. Auth Endpoints
    // 2.1 POST /api/auth/lookup-donor
    if (method === 'POST' && path.includes('/auth/lookup-donor')) {
      if (!body || (!body.documento && !body.email && !body.correo && !body.numero_documento)) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: {
              code: 'BAD_REQUEST',
              message: 'Debe proporcionar un tipo_documento y documento o un correo electrónico',
            },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const email = body.email || body.correo;
      const doc = body.documento || body.numero_documento;
      if (email === 'noexiste@test.com' || doc === '000000000') {
        return {
          status: 200,
          statusText: 'OK',
          headers: mockHeaders,
          body: {
            success: true,
            data: null,
            message: 'Donante no encontrado',
          } as T,
          rawText: '{"success":true,"data":null}',
          durationMs: 1,
        };
      }

      const hasSecAccount = body.hasSecurityAccount ?? (email === 'con.cuenta@test.com' || doc === '99887766');
      return {
        status: 200,
        statusText: 'OK',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            id: 'don-lookup-uuid-1234',
            tipo_persona: body.tipo_persona || 'NATURAL',
            tipo_documento: body.tipo_documento || 'CC',
            numero_documento: doc || '1098765432',
            nombre_razon_social: 'Donante Verificado',
            correo: email || 'donante.verificado@test.com',
            celular: '3001234567',
            ciudad: 'Cali',
            hasSecurityAccount: hasSecAccount,
            isReturningDonor: true,
            previousDonationsCount: 2,
            hasActiveSponsorship: false,
          },
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    // 2.2 POST /api/auth/register-donor & /api/auth/registro
    if (method === 'POST' && (path.includes('/auth/register-donor') || path.endsWith('/auth/registro'))) {
      const email = (body?.email || '').trim().toLowerCase();
      const password = body?.password || '';

      if (!body || !body.nombre || !email || !password) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Todos los campos obligatorios deben ser diligenciados' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      // Email format
      if (!email.includes('@') || !email.includes('.')) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'INVALID_EMAIL', message: 'El correo electrónico no es válido' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      // Password complexity
      const hasUpper = /[A-Z]/.test(password);
      const hasLower = /[a-z]/.test(password);
      const hasNumber = /\d/.test(password);
      const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password);
      if (password.length < 8 || !hasUpper || !hasLower || !hasNumber || !hasSpecial) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: {
              code: 'WEAK_PASSWORD',
              message: 'La contraseña debe tener al menos 8 caracteres e incluir mayúsculas, minúsculas, números y un carácter especial',
            },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      // Duplicate email conflict
      if (email.includes('duplicado') || email.includes('already-registered') || email === 'donante.recurrente@test.com') {
        return {
          status: 409,
          statusText: 'Conflict',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'EMAIL_ALREADY_EXISTS', message: 'El correo electrónico ya se encuentra registrado' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const secUserId = `sec-usr-${Date.now()}`;
      return {
        status: 201,
        statusText: 'Created',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            token: `sec_jwt_${secUserId}_mock_token`,
            user: {
              id: secUserId,
              nombre: body.nombre,
              email: email,
              rol: 'DONANTE',
            },
            donor: {
              id: `don-${Date.now()}`,
              usuario_id: secUserId,
              tipo_persona: body.tipo_persona || 'NATURAL',
              tipo_documento: body.tipo_documento || 'CC',
              numero_documento: body.numero_documento || '1098765432',
              nombre_razon_social: body.nombre,
              correo: email,
              celular: body.celular || '3001234567',
              ciudad: body.ciudad || 'Cali',
            },
          },
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    // 2.3 POST /api/auth/login
    if (method === 'POST' && path.includes('/auth/login')) {
      const email = (body?.email || body?.identificador || '').trim().toLowerCase();
      const password = body?.password || '';

      if (!email || !password) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'MISSING_CREDENTIALS', message: 'Correo y contraseña requeridos' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      if (password === 'WrongPassword!' || email === 'invalid@credentials.com') {
        return {
          status: 401,
          statusText: 'Unauthorized',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const secUserId = 'sec-usr-998877';
      return {
        status: 200,
        statusText: 'OK',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            token: `sec_jwt_${secUserId}_authenticated`,
            user: {
              id: secUserId,
              nombre: 'Juan Pérez',
              email: email,
              rol: 'DONANTE',
            },
            donor: {
              id: 'd0a1b2c3-4d5e-6f7a-8b9c-0d1e2f3a4b5c',
              usuario_id: secUserId,
              tipo_persona: 'NATURAL',
              tipo_documento: 'CC',
              numero_documento: '1234567890',
              nombre_razon_social: 'Juan Pérez',
              correo: email,
            },
          },
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    // 2.4 GET /api/auth/me & GET /api/auth/perfil
    if (method === 'GET' && (path.includes('/auth/me') || path.includes('/auth/perfil'))) {
      if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ') || authHeader.includes('expired') || authHeader.includes('invalid')) {
        return {
          status: 401,
          statusText: 'Unauthorized',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Token de autenticación inválido o ausente' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      return {
        status: 200,
        statusText: 'OK',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            user: {
              id: 'sec-usr-998877',
              nombre: 'Juan Pérez',
              email: 'juan.perez@example.com',
              rol: 'DONANTE',
            },
            donor: {
              id: 'd0a1b2c3-4d5e-6f7a-8b9c-0d1e2f3a4b5c',
              usuario_id: 'sec-usr-998877',
              tipo_persona: 'NATURAL',
              tipo_documento: 'CC',
              numero_documento: '1234567890',
              nombre_razon_social: 'Juan Pérez',
              correo: 'juan.perez@example.com',
              celular: '3001234567',
              ciudad: 'Cali',
            },
            metrics: {
              totalDonado: 150000,
              cantidadDonaciones: 3,
              donacionesAprobadas: 3,
              esPadrinoActivo: true,
              ultimaDonacionFecha: '2026-11-01T15:30:00.000Z',
            },
            donations: [
              {
                id: 'don-111',
                monto: 50000,
                tipo: 'RECURRENTE_PADRINO',
                estado_transaccion: 'APROBADA',
                referencia: 'ASISCO-PADC-12345',
                createdAt: '2026-11-01T15:30:00.000Z',
                certificates: [
                  {
                    id: 'cert-1',
                    tipo_certificado: 'COMPROBANTE_PAGO',
                    numero_consecutivo: 'REC-2026-0001',
                    url_archivo: 'https://storage.example.com/rec-1.pdf',
                  },
                ],
              },
            ],
            sponsorships: [
              {
                id: 'spon-222',
                cuota_mensual: 50000,
                dia_cobro: 15,
                estado: 'ACTIVA',
                fecha_inicio: '2026-09-15T00:00:00.000Z',
                fecha_fin: null,
              },
            ],
            certificates: [
              {
                id: 'cert-1',
                tipo_certificado: 'COMPROBANTE_PAGO',
                numero_consecutivo: 'REC-2026-0001',
                fecha_emision: '2026-11-01T15:30:00.000Z',
                url_archivo: 'https://storage.example.com/rec-1.pdf',
              },
            ],
          },
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    // 2.5 PATCH /api/auth/cambiar-contrasena
    if (method === 'PATCH' && path.includes('/auth/cambiar-contrasena')) {
      if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ') || authHeader.includes('expired')) {
        return {
          status: 401,
          statusText: 'Unauthorized',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Token de autenticación inválido o ausente' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const currentPass = body?.contrasenaActual || body?.passwordActual;
      const newPass = body?.nuevaContrasena || body?.nuevaPassword;

      if (currentPass === 'WrongPassword!') {
        return {
          status: 401,
          statusText: 'Unauthorized',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'WRONG_CURRENT_PASSWORD', message: 'La contraseña actual no es correcta' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const hasUpper = /[A-Z]/.test(newPass || '');
      const hasLower = /[a-z]/.test(newPass || '');
      const hasNumber = /\d/.test(newPass || '');
      const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPass || '');
      if (!newPass || newPass.length < 8 || !hasUpper || !hasLower || !hasNumber || !hasSpecial) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: {
              code: 'WEAK_PASSWORD',
              message: 'La nueva contraseña debe tener al menos 8 caracteres e incluir mayúsculas, minúsculas, números y un carácter especial',
            },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      if (currentPass === newPass) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'SAME_PASSWORD', message: 'La nueva contraseña no puede ser idéntica a la anterior' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      return {
        status: 200,
        statusText: 'OK',
        headers: mockHeaders,
        body: {
          success: true,
          message: 'Contraseña actualizada exitosamente',
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    // 2.6 PATCH /api/auth/me/sponsorships/:id
    if (method === 'PATCH' && path.includes('/auth/me/sponsorships/')) {
      const sponId = path.split('/sponsorships/')[1]?.split('?')[0] || '';

      if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ') || authHeader.includes('expired')) {
        return {
          status: 401,
          statusText: 'Unauthorized',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Token de autenticación requerido' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      // Check 403 Forbidden: sponsorship belongs to another donor
      if (sponId.includes('alien') || sponId.includes('other') || sponId.includes('forbidden') || sponId === 'spon-alien-999') {
        return {
          status: 403,
          statusText: 'Forbidden',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'FORBIDDEN', message: 'No tiene autorización para modificar esta suscripción' },
          } as T,
          rawText: '{"success":false,"error":{"code":"FORBIDDEN"}}',
          durationMs: 1,
        };
      }

      if (sponId === 'not-found' || sponId === 'spon-missing-404') {
        return {
          status: 404,
          statusText: 'Not Found',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'NOT_FOUND', message: 'Suscripción no encontrada' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const monto = body?.monto ?? body?.cuota_mensual;
      if (monto !== undefined && (typeof monto !== 'number' || monto <= 0)) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'BAD_REQUEST', message: 'La cuota mensual debe ser mayor a 0' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const diaCobro = body?.dia_cobro;
      if (diaCobro !== undefined && (typeof diaCobro !== 'number' || diaCobro < 1 || diaCobro > 31)) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'BAD_REQUEST', message: 'El día de cobro debe estar entre 1 y 31' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      return {
        status: 200,
        statusText: 'OK',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            id: sponId,
            donante_id: 'd0a1b2c3-4d5e-6f7a-8b9c-0d1e2f3a4b5c',
            cuota_mensual: monto ?? 60000,
            dia_cobro: diaCobro ?? 20,
            estado: body?.estado || 'PAUSADA',
            fecha_inicio: '2026-09-15T00:00:00.000Z',
            fecha_fin: body?.estado === 'CANCELADA' ? new Date().toISOString() : null,
            updatedAt: new Date().toISOString(),
          },
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    // 2.7 GET /api/donations/ref/:reference and /reference/:reference
    if (method === 'GET' && (path.includes('/donations/reference/') || path.includes('/donations/ref/'))) {
      const ref = (path.includes('/donations/reference/')
        ? path.split('/donations/reference/')[1]
        : path.split('/donations/ref/')[1] || ''
      )?.split('?')[0] || '';
      const existing = inMemoryDonations.get(ref);
      const estado = existing?.estado_transaccion || 'APROBADA';
      const hasCerts = estado === 'APROBADA';
      return {
        status: 200,
        statusText: 'OK',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            id: existing?.id || 'mock-donation-ref-id',
            referencia: ref,
            monto: existing?.monto ?? 50000,
            tipo: existing?.tipo || 'MONETARIA',
            estado_transaccion: estado,
            isReturningDonor: true,
            previousDonationsCount: 2,
            hasSecurityAccount: true,
            donor: {
              id: 'mock-donante-id',
              nombre_razon_social: existing?.donor?.nombre_razon_social || 'Donante Test',
              correo: existing?.donor?.correo || 'donante@test.com',
              usuario_id: 'sec-usr-998877',
            },
            certificates: hasCerts
              ? [
                  {
                    id: 'cert-mock-1',
                    tipo_certificado: 'COMPROBANTE_PAGO',
                    url_archivo: 'https://storage.test/cert.pdf',
                  },
                ]
              : [],
            ...(hasCerts
              ? {
                  certificate: {
                    id: 'cert-mock-1',
                    tipo_certificado: 'COMPROBANTE_PAGO',
                    url_archivo: 'https://storage.test/cert.pdf',
                  },
                }
              : {}),
          },
        } as T,
        rawText: '{"success":true}',
        durationMs: 1,
      };
    }

    // 3. Existing Endpoints Mock Responses
    if (method === 'POST' && path.includes('/donations')) {
      if (!body || !body.donor || body.monto === 0 || (body.monto !== undefined && body.monto !== null && body.monto < 0) || body.habeas_data !== true) {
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

      const donor = body.donor;
      if (!donor.nombre_razon_social || !donor.nombre_razon_social.trim() || !donor.correo || !donor.correo.trim()) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Nombre y correo son requeridos' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      const validDocTypes = ['CC', 'CE', 'NIT', 'PASAPORTE', 'TI'];
      if (!validDocTypes.includes(donor.tipo_documento)) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Tipo de documento inválido' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      if (!donor.correo.includes('@') || !donor.correo.includes('.')) {
        return {
          status: 400,
          statusText: 'Bad Request',
          headers: mockHeaders,
          body: {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Formato de correo inválido' },
          } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      if (body.tipo === 'EN_ESPECIE') {
        const desc = body.descripcion_especie;
        if (!desc || !desc.trim() || desc.trim().length < 5) {
          return {
            status: 400,
            statusText: 'Bad Request',
            headers: mockHeaders,
            body: {
              success: false,
              error: { code: 'VALIDATION_ERROR', message: 'Descripción de especie requerida (mínimo 5 caracteres)' },
            } as T,
            rawText: '{"success":false}',
            durationMs: 1,
          };
        }
      }

      const seq = ++refCounter;
      const ref = `ASISCO-${body.tipo === 'EN_ESPECIE' ? 'ESP' : 'MON'}-${Date.now()}-${seq}`;
      const donationRecord = {
        id: `mock-donation-${seq}`,
        referencia: ref,
        tipo: body.tipo,
        monto: body.tipo === 'EN_ESPECIE' ? null : body.monto,
        estado_transaccion: 'PENDIENTE',
        donor: body.donor,
        requiere_certificado: body.requiere_certificado,
      };
      inMemoryDonations.set(ref, donationRecord);

      return {
        status: 201,
        statusText: 'Created',
        headers: mockHeaders,
        body: {
          success: true,
          data: {
            donation: donationRecord,
            checkout:
              body.tipo === 'MONETARIA'
                ? {
                    reference: ref,
                    amountInCents: body.monto * 100,
                    currency: 'COP',
                    signature: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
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
      const checksum = body?.signature?.checksum;
      const transId = body?.data?.transaction?.id || '';
      const ref = body?.data?.transaction?.reference || '';
      const status = body?.data?.transaction?.status;

      if (
        checksum === 'invalid_checksum' ||
        checksum === '0000000000000000000000000000000000000000000000000000000000000000' ||
        transId.includes('attacker') ||
        transId.includes('forged')
      ) {
        return {
          status: 401,
          statusText: 'Unauthorized',
          headers: mockHeaders,
          body: { success: false, error: { code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature' } } as T,
          rawText: '{"success":false}',
          durationMs: 1,
        };
      }

      if (ref && inMemoryDonations.has(ref)) {
        const record = inMemoryDonations.get(ref);
        if (status === 'APPROVED') {
          record.estado_transaccion = 'APROBADA';
        } else if (status === 'DECLINED') {
          record.estado_transaccion = 'RECHAZADA';
        } else if (status === 'VOIDED') {
          record.estado_transaccion = 'ANULADA';
        }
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

    // 404 for non-existent / unmatched routes
    return {
      status: 404,
      statusText: 'Not Found',
      headers: mockHeaders,
      body: { success: false, error: { code: 'NOT_FOUND', message: 'Endpoint not found' } } as T,
      rawText: '{"success":false}',
      durationMs: 1,
    };
  }
}

const inMemoryDonations = new Map<string, any>();
let refCounter = 1000;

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
