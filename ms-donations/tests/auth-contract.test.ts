/**
 * Automated Contract Verification Test Suite
 * File: ms-donations/tests/auth-contract.test.ts
 *
 * Verifies contract alignment between ms-donations and ms-security:
 * 1. Payload schema validation and error 400 responses for invalid inputs (bad email, weak password, missing fields).
 * 2. Contract mapping to ms-security schemas (nombres, apellidos, numero_identificacion, correo_usuario, contraseña_usuario).
 * 3. Successful donor activation/registration flow with auto-login token chaining and donor linkage.
 * 4. Resilient handling of field aliases (documento/numero_documento, correo/email, etc.).
 */

import {
  splitFullName,
  SecurityService,
  type RegisterUserPayload,
  type SecurityAuthResponse,
} from '../src/services/security.service.js';
import {
  validateRegisterDonorDTO,
  assertValidRegisterDonorDTO,
  validateLookupDonorDTO,
  validateLoginDTO,
  validateChangePasswordDTO,
} from '../src/dtos/auth.dto.js';
import { MockSecurityService } from './mocks/mock-security.service.js';
import {
  ValidationError,
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../src/utils/errors.js';
import type { TestCase, TestContext } from './e2e/types.js';

// Simple assert helpers
function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`Assertion Failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(
      `Assertion Failed: ${message} (Expected: ${String(expected)}, Actual: ${String(actual)})`
    );
  }
}

// =============================================================================
// TEST DEFINITIONS
// =============================================================================

export const authContractTests: TestCase[] = [
  // ---------------------------------------------------------------------------
  // 1. Name Splitting & Helper Contract Invariants
  // ---------------------------------------------------------------------------
  {
    id: 'CONTRACT-NAME-SPLIT-1',
    tier: 1,
    feature: 'Contract Alignment: Name Splitting',
    name: 'splitFullName splits multi-word names into nombres and apellidos',
    run: async () => {
      const result1 = splitFullName('Carlos Mario Mendoza');
      assertEqual(result1.nombres, 'Carlos Mario', 'Multi-word nombres must contain all words except last');
      assertEqual(result1.apellidos, 'Mendoza', 'Multi-word apellidos must contain last word');

      const result2 = splitFullName('Ana Sofía Gómez Pérez');
      assertEqual(result2.nombres, 'Ana Sofía Gómez', 'Multi-word nombres must be preserved');
      assertEqual(result2.apellidos, 'Pérez', 'Multi-word apellidos must be the last surname');
    },
  },
  {
    id: 'CONTRACT-NAME-SPLIT-2',
    tier: 1,
    feature: 'Contract Alignment: Name Splitting',
    name: 'splitFullName handles single-word and corporate names with non-empty apellidos',
    run: async () => {
      // Single word corporate donor: apellidos must never be empty because ms-security has minLength: 1
      const single = splitFullName('Acme');
      assertEqual(single.nombres, 'Acme', 'Single word becomes nombres');
      assertEqual(single.apellidos, 'ASISCO', 'Single word receives default ASISCO apellido');

      const corporate = splitFullName('Fundación');
      assertEqual(corporate.nombres, 'Fundación', 'Single corporate word becomes nombres');
      assertEqual(corporate.apellidos, 'ASISCO', 'Apellidos must be non-empty');

      const empty = splitFullName('   ');
      assertEqual(empty.nombres, 'Donante', 'Whitespace string defaults to Donante');
      assertEqual(empty.apellidos, 'ASISCO', 'Whitespace string defaults to ASISCO apellido');
    },
  },

  // ---------------------------------------------------------------------------
  // 2. DTO Payload Schema Validation & 400 Bad Request Prevention
  // ---------------------------------------------------------------------------
  {
    id: 'CONTRACT-DTO-VALID-1',
    tier: 1,
    feature: 'DTO Validation & Aliases',
    name: 'validateRegisterDonorDTO accepts canonical payload from DonorAuthPage',
    run: async () => {
      const validPayload = {
        nombre: 'Carlos Mario Mendoza',
        email: 'carlos.mendoza@example.com',
        password: 'Password123!',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
        tipo_persona: 'NATURAL',
        celular: '3157894561',
        ciudad: 'Cali',
      };

      const result = validateRegisterDonorDTO(validPayload);
      assert(result.isValid, 'Canonical payload must be valid');
      assert(result.value !== undefined, 'Validated value must be produced');
      assertEqual(result.value?.nombre, 'Carlos Mario Mendoza', 'Nombre matches');
      assertEqual(result.value?.email, 'carlos.mendoza@example.com', 'Email matches');
      assertEqual(result.value?.numero_documento, '1098765432', 'Numero documento matches');
      assertEqual(result.value?.tipo_persona, 'NATURAL', 'Tipo persona matches');
    },
  },
  {
    id: 'CONTRACT-DTO-ALIASES-1',
    tier: 1,
    feature: 'DTO Validation & Aliases',
    name: 'validateRegisterDonorDTO accepts field aliases (documento, correo, nombre_razon_social)',
    run: async () => {
      const aliasPayload = {
        nombre_razon_social: 'Inversiones del Café SAS',
        correo: 'contacto@inversionescafe.com',
        password: 'Password123!',
        tipo_documento: 'NIT',
        documento: '901234567-1',
        tipo_persona: 'JURIDICA',
      };

      const result = validateRegisterDonorDTO(aliasPayload);
      assert(result.isValid, 'Payload with aliases must pass validation without 400');
      assertEqual(result.value?.nombre, 'Inversiones del Café SAS', 'nombre_razon_social maps to nombre');
      assertEqual(result.value?.email, 'contacto@inversionescafe.com', 'correo maps to email');
      assertEqual(result.value?.numero_documento, '901234567-1', 'documento maps to numero_documento');
      assertEqual(result.value?.tipo_documento, 'NIT', 'tipo_documento matches NIT');
      assertEqual(result.value?.tipo_persona, 'JURIDICA', 'tipo_persona matches JURIDICA');
    },
  },
  {
    id: 'CONTRACT-DTO-INVALID-1',
    tier: 2,
    feature: 'DTO Validation: Error Handling',
    name: 'validateRegisterDonorDTO rejects missing mandatory fields with ValidationError',
    run: async () => {
      // Empty object
      const emptyResult = validateRegisterDonorDTO({});
      assert(!emptyResult.isValid, 'Empty object must be invalid');
      const emptyErrors = emptyResult.errors || [];
      assert(emptyErrors.some((e) => e.includes('nombre')), 'Must report missing nombre');
      assert(emptyErrors.some((e) => e.includes('email')), 'Must report missing email');
      assert(emptyErrors.some((e) => e.includes('password')), 'Must report missing password');
      assert(emptyErrors.some((e) => e.includes('tipo_documento')), 'Must report missing tipo_documento');
      assert(emptyErrors.some((e) => e.includes('numero_documento')), 'Must report missing numero_documento');

      // assertValid throws ValidationError (HTTP 400)
      let threw = false;
      try {
        assertValidRegisterDonorDTO({});
      } catch (err) {
        threw = true;
        assert(err instanceof ValidationError, 'Must throw ValidationError');
        assertEqual((err as ValidationError).statusCode, 400, 'ValidationError status must be 400');
      }
      assert(threw, 'assertValidRegisterDonorDTO must throw on invalid input');
    },
  },
  {
    id: 'CONTRACT-DTO-INVALID-2',
    tier: 2,
    feature: 'DTO Validation: Error Handling',
    name: 'validateRegisterDonorDTO rejects malformed email and weak password',
    run: async () => {
      // Bad email
      const badEmail = validateRegisterDonorDTO({
        nombre: 'Valid Name',
        email: 'invalid-email-format',
        password: 'Password123!',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
      });
      assert(!badEmail.isValid, 'Bad email format must fail');
      assert((badEmail.errors || []).some((e) => e.includes('email')), 'Must flag email error');

      // Weak password: no uppercase
      const noUpper = validateRegisterDonorDTO({
        nombre: 'Valid Name',
        email: 'valid@example.com',
        password: 'password123!',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
      });
      assert(!noUpper.isValid, 'Password without uppercase must fail');
      assert((noUpper.errors || []).some((e) => e.includes('password')), 'Must flag password error');

      // Weak password: too short
      const shortPass = validateRegisterDonorDTO({
        nombre: 'Valid Name',
        email: 'valid@example.com',
        password: 'P1!',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
      });
      assert(!shortPass.isValid, 'Short password must fail');

      // Weak password: no special char
      const noSpecial = validateRegisterDonorDTO({
        nombre: 'Valid Name',
        email: 'valid@example.com',
        password: 'Password1234',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
      });
      assert(!noSpecial.isValid, 'Password without special char must fail');
    },
  },
  {
    id: 'CONTRACT-DTO-INVALID-3',
    tier: 2,
    feature: 'DTO Validation: Error Handling',
    name: 'validateRegisterDonorDTO rejects invalid doc type and document length',
    run: async () => {
      const badDocType = validateRegisterDonorDTO({
        nombre: 'Valid Name',
        email: 'valid@example.com',
        password: 'Password123!',
        tipo_documento: 'INVALID_TYPE',
        numero_documento: '1098765432',
      });
      assert(!badDocType.isValid, 'Invalid document type must fail');

      const shortDocNum = validateRegisterDonorDTO({
        nombre: 'Valid Name',
        email: 'valid@example.com',
        password: 'Password123!',
        tipo_documento: 'CC',
        numero_documento: '12', // Min length is 4
      });
      assert(!shortDocNum.isValid, 'Document number shorter than 4 chars must fail');
    },
  },

  // ---------------------------------------------------------------------------
  // 3. ms-security Schema Request Mapping & Transformation
  // ---------------------------------------------------------------------------
  {
    id: 'CONTRACT-SEC-MAP-1',
    tier: 1,
    feature: 'ms-security Schema Mapping',
    name: 'SecurityService maps registration payload into exact ms-security Spanish snake_case keys',
    run: async () => {
      let interceptedRegisterBody: any = null;
      let interceptedLoginBody: any = null;

      const customFetch = async (url: string | URL | Request, init?: RequestInit) => {
        const urlStr = String(url);
        const parsed = init?.body ? JSON.parse(String(init.body)) : {};

        // Handle /registro
        if (urlStr.includes('/registro')) {
          interceptedRegisterBody = parsed;
          return new Response(
            JSON.stringify({
              id_usuario: 88,
              correo_usuario: parsed.correo_usuario,
              nombres: parsed.nombres,
              apellidos: parsed.apellidos,
              numero_identificacion: parsed.numero_identificacion,
              rol: parsed.rol,
              creado_en: new Date().toISOString(),
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
          );
        }

        // Handle /login
        if (urlStr.includes('/login')) {
          interceptedLoginBody = parsed;
          return new Response(
            JSON.stringify({
              token: 'test-jwt-token-mapped-xyz',
              usuario: {
                id_usuario: 88,
                correo_usuario: parsed.correo_usuario,
                roles: ['DONANTE'],
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }

        return new Response('Not Found', { status: 404 });
      };

      const secService = new SecurityService({
        baseUrl: 'https://ms-security.local',
        fetchFn: customFetch,
      });

      const regPayload: RegisterUserPayload = {
        nombre: 'Carlos Mario Mendoza',
        email: 'carlos.mario@example.com',
        password: 'Password123!',
        documento: '1098765432',
        tipo_documento: 'CC',
        rol: 'DONANTE',
      };

      const authRes = await secService.registerUser(regPayload);

      // Verify exact keys sent to POST /api/auth/registro
      assert(interceptedRegisterBody !== null, 'Registration body must have been intercepted');
      assertEqual(interceptedRegisterBody.nombres, 'Carlos Mario', 'Must send nombres');
      assertEqual(interceptedRegisterBody.apellidos, 'Mendoza', 'Must send apellidos');
      assertEqual(interceptedRegisterBody.numero_identificacion, '1098765432', 'Must send numero_identificacion');
      assertEqual(interceptedRegisterBody.correo_usuario, 'carlos.mario@example.com', 'Must send correo_usuario');
      assertEqual(interceptedRegisterBody.contraseña_usuario, 'Password123!', 'Must send contraseña_usuario');
      assertEqual(interceptedRegisterBody.rol, 'DONANTE', 'Must send rol');
      assertEqual(interceptedRegisterBody.tipo_documento, 'CC', 'Must send tipo_documento');

      // Verify forbidden old keys are NOT sent
      assert(!('nombre' in interceptedRegisterBody), 'Old key "nombre" must NOT be in ms-security request');
      assert(!('email' in interceptedRegisterBody), 'Old key "email" must NOT be in ms-security request');
      assert(!('password' in interceptedRegisterBody), 'Old key "password" must NOT be in ms-security request');
      assert(!('documento' in interceptedRegisterBody), 'Old key "documento" must NOT be in ms-security request');

      // Verify auto-login body
      assert(interceptedLoginBody !== null, 'Login body must have been intercepted');
      assertEqual(interceptedLoginBody.correo_usuario, 'carlos.mario@example.com', 'Auto-login sends correo_usuario');
      assertEqual(interceptedLoginBody.contraseña_usuario, 'Password123!', 'Auto-login sends contraseña_usuario');

      // Verify returned unified SecurityAuthResponse
      assertEqual(authRes.token, 'test-jwt-token-mapped-xyz', 'Session JWT must be acquired');
      assertEqual(authRes.usuario.id, '88', 'User ID must be mapped as string');
      assertEqual(authRes.usuario.email, 'carlos.mario@example.com', 'Email must match');
      assertEqual(authRes.usuario.nombre, 'Carlos Mario Mendoza', 'Unified full name must be composed');
      assertEqual(authRes.usuario.rol, 'DONANTE', 'Rol must be DONANTE');
      assertEqual(authRes.usuario.documento, '1098765432', 'Documento must be preserved');
    },
  },
  {
    id: 'CONTRACT-SEC-MAP-2',
    tier: 1,
    feature: 'ms-security Schema Mapping',
    name: 'SecurityService maps login payload to { correo_usuario, contraseña_usuario } with additionalProperties: false',
    run: async () => {
      let loginBody: any = null;

      const customFetch = async (url: string | URL | Request, init?: RequestInit) => {
        loginBody = JSON.parse(String(init?.body));
        return new Response(
          JSON.stringify({
            token: 'test-jwt-login-token-456',
            usuario: {
              id_usuario: 99,
              correo_usuario: loginBody.correo_usuario,
              roles: ['DONANTE'],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      const secService = new SecurityService({
        baseUrl: 'https://ms-security.local',
        fetchFn: customFetch,
      });

      const res = await secService.loginUser({
        email: 'donor.login@example.com',
        password: 'Password123!',
      });

      assertEqual(loginBody.correo_usuario, 'donor.login@example.com', 'Login sends correo_usuario');
      assertEqual(loginBody.contraseña_usuario, 'Password123!', 'Login sends contraseña_usuario');
      assert(!('email' in loginBody), 'Login must NOT send "email"');
      assert(!('password' in loginBody), 'Login must NOT send "password"');
      assertEqual(res.token, 'test-jwt-login-token-456', 'Token parsed correctly');
      assertEqual(res.usuario.id, '99', 'id_usuario mapped to id');
    },
  },
  {
    id: 'CONTRACT-SEC-MAP-3',
    tier: 1,
    feature: 'ms-security Schema Mapping',
    name: 'SecurityService maps changePassword payload to { contraseña_actual, nueva_contraseña }',
    run: async () => {
      let patchBody: any = null;
      let authHeader: string | null = null;

      const customFetch = async (url: string | URL | Request, init?: RequestInit) => {
        patchBody = JSON.parse(String(init?.body));
        const headers = new Headers(init?.headers);
        authHeader = headers.get('Authorization');
        return new Response(
          JSON.stringify({
            mensaje: 'Contraseña actualizada exitosamente',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      const secService = new SecurityService({
        baseUrl: 'https://ms-security.local',
        fetchFn: customFetch,
      });

      const res = await secService.changePassword('sample-jwt-token-789', {
        contrasenaActual: 'OldPassword123!',
        nuevaContrasena: 'NewPassword456!',
      });

      assertEqual(authHeader, 'Bearer sample-jwt-token-789', 'Bearer token passed');
      assertEqual(patchBody.contraseña_actual, 'OldPassword123!', 'Sends contraseña_actual');
      assertEqual(patchBody.nueva_contraseña, 'NewPassword456!', 'Sends nueva_contraseña');
      assert(!('contrasenaActual' in patchBody), 'Must NOT send contrasenaActual without tilde');
      assert(!('nuevaContrasena' in patchBody), 'Must NOT send nuevaContrasena without tilde');
      assertEqual(res.success, true, 'Reports success true');
      assertEqual(res.message, 'Contraseña actualizada exitosamente', 'Preserves mensaje');
    },
  },
  {
    id: 'CONTRACT-SEC-MAP-4',
    tier: 1,
    feature: 'ms-security Schema Mapping',
    name: 'SecurityService parses root UsuarioPerfil from GET /api/auth/perfil',
    run: async () => {
      const customFetch = async () => {
        // Real ms-security returns root UsuarioPerfil
        return new Response(
          JSON.stringify({
            id_usuario: 55,
            correo_usuario: 'perfil.user@example.com',
            nombres: 'María Camila',
            apellidos: 'Restrepo',
            tipo_documento: 'CC',
            numero_identificacion: '987654321',
            roles: [{ id_rol: 3, nombre_rol: 'DONANTE' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      const secService = new SecurityService({
        baseUrl: 'https://ms-security.local',
        fetchFn: customFetch,
      });

      const profile = await secService.getUserProfile('valid-jwt-token-perfil');
      assertEqual(profile.id, '55', 'id_usuario parsed as id');
      assertEqual(profile.email, 'perfil.user@example.com', 'correo_usuario parsed as email');
      assertEqual(profile.nombre, 'María Camila Restrepo', 'nombres + apellidos formatted as nombre');
      assertEqual(profile.rol, 'DONANTE', 'roles[0].nombre_rol parsed as rol');
      assertEqual(profile.documento, '987654321', 'numero_identificacion parsed as documento');
      assertEqual(profile.tipo_documento, 'CC', 'tipo_documento parsed');

      // Also verify Spanish alias obtenerPerfil
      const profileAlias = await secService.obtenerPerfil('valid-jwt-token-perfil');
      assertEqual(profileAlias.id, '55', 'obtenerPerfil returns identical profile');
    },
  },

  // ---------------------------------------------------------------------------
  // 4. End-to-End Registration & Auto-Login Token Chaining
  // ---------------------------------------------------------------------------
  {
    id: 'CONTRACT-AUTO-LOGIN-1',
    tier: 1,
    feature: 'Auto-Login Session Chaining',
    name: 'Registration automatically invokes loginUser to obtain JWT when ms-security returns 201 without token',
    run: async () => {
      const calls: string[] = [];

      const customFetch = async (url: string | URL | Request, init?: RequestInit) => {
        const urlStr = String(url);
        if (urlStr.includes('/registro')) {
          calls.push('POST /registro');
          // Faithful live ms-security response: HTTP 201 without token
          return new Response(
            JSON.stringify({
              id_usuario: 101,
              correo_usuario: 'autologin.donor@example.com',
              nombres: 'David',
              apellidos: 'Ospina',
              numero_identificacion: '1122334455',
              rol: 'DONANTE',
              creado_en: '2026-11-06T20:50:00.000Z',
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
          );
        }

        if (urlStr.includes('/login')) {
          calls.push('POST /login');
          return new Response(
            JSON.stringify({
              token: 'jwt-auto-login-session-token-abc',
              usuario: {
                id_usuario: 101,
                correo_usuario: 'autologin.donor@example.com',
                roles: ['DONANTE'],
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }

        return new Response('Not Found', { status: 404 });
      };

      const secService = new SecurityService({
        baseUrl: 'https://ms-security.local',
        fetchFn: customFetch,
      });

      const response = await secService.registerUser({
        nombre: 'David Ospina',
        email: 'autologin.donor@example.com',
        password: 'Password123!',
        documento: '1122334455',
        tipo_documento: 'CC',
      });

      // Verify sequence of execution
      assertEqual(calls.length, 2, 'Must have made exactly 2 HTTP requests');
      assertEqual(calls[0], 'POST /registro', 'First call must be POST /registro');
      assertEqual(calls[1], 'POST /login', 'Second call must be chained POST /login');

      // Verify unified response
      assertEqual(response.token, 'jwt-auto-login-session-token-abc', 'Token must be populated from login call');
      assertEqual(response.usuario.id, '101', 'User id must match');
      assertEqual(response.usuario.nombre, 'David Ospina', 'Full name reconstructed');
      assertEqual(response.usuario.email, 'autologin.donor@example.com', 'Email matches');
      assertEqual(response.usuario.rol, 'DONANTE', 'Rol is DONANTE');
    },
  },

  // ---------------------------------------------------------------------------
  // 5. Upstream HTTP Error Propagation & Mapping
  // ---------------------------------------------------------------------------
  {
    id: 'CONTRACT-ERROR-PROPAGATION-1',
    tier: 2,
    feature: 'Error Propagation',
    name: 'SecurityService maps ms-security 409 conflict to ConflictError',
    run: async () => {
      const customFetch = async () => {
        return new Response(
          JSON.stringify({
            error: 'Ese correo ya está registrado',
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        );
      };

      const secService = new SecurityService({
        baseUrl: 'https://ms-security.local',
        fetchFn: customFetch,
      });

      let threw = false;
      try {
        await secService.registerUser({
          nombre: 'Duplicate User',
          email: 'duplicate@example.com',
          password: 'Password123!',
        });
      } catch (err) {
        threw = true;
        assert(err instanceof ConflictError, 'Must throw ConflictError on 409');
        assertEqual((err as ConflictError).statusCode, 409, 'Status must be 409');
      }
      assert(threw, 'Must throw on 409 conflict');
    },
  },
  {
    id: 'CONTRACT-ERROR-PROPAGATION-2',
    tier: 2,
    feature: 'Error Propagation',
    name: 'SecurityService maps ms-security 400 validation error to BadRequestError',
    run: async () => {
      const customFetch = async () => {
        return new Response(
          JSON.stringify({
            error: 'nombres, apellidos, numero_identificacion, correo_usuario, contraseña_usuario y rol son obligatorios',
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      };

      const secService = new SecurityService({
        baseUrl: 'https://ms-security.local',
        fetchFn: customFetch,
      });

      let threw = false;
      try {
        await secService.registerUser({
          nombre: 'Invalid User',
          email: 'invalid@example.com',
          password: 'Password123!',
        });
      } catch (err) {
        threw = true;
        assert(err instanceof BadRequestError, 'Must throw BadRequestError on 400');
        assertEqual((err as BadRequestError).statusCode, 400, 'Status must be 400');
        assert(
          (err as BadRequestError).message.includes('obligatorios'),
          'Preserves ms-security error message'
        );
      }
      assert(threw, 'Must throw on 400');
    },
  },
  {
    id: 'CONTRACT-ERROR-PROPAGATION-3',
    tier: 2,
    feature: 'Error Propagation',
    name: 'SecurityService maps ms-security 401 invalid credentials to UnauthorizedError',
    run: async () => {
      const customFetch = async () => {
        return new Response(
          JSON.stringify({
            error: 'Correo o contraseña incorrectos',
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      };

      const secService = new SecurityService({
        baseUrl: 'https://ms-security.local',
        fetchFn: customFetch,
      });

      let threw = false;
      try {
        await secService.loginUser({
          email: 'wrong@example.com',
          password: 'WrongPassword!',
        });
      } catch (err) {
        threw = true;
        assert(err instanceof UnauthorizedError, 'Must throw UnauthorizedError on 401');
        assertEqual((err as UnauthorizedError).statusCode, 401, 'Status must be 401');
      }
      assert(threw, 'Must throw on 401');
    },
  },
];

// =============================================================================
// STANDALONE RUNNER
// =============================================================================

export async function runAllContractTests(): Promise<boolean> {
  console.log('\n============================================================');
  console.log('       MS-DONATIONS <-> MS-SECURITY CONTRACT TESTS');
  console.log('============================================================');
  console.log(`Total Contract Tests: ${authContractTests.length}\n`);

  let passed = 0;
  let failed = 0;

  const mockCtx: TestContext = {
    baseUrl: 'http://localhost:3000',
    dryRun: true,
    wompiIntegritySecret: 'secret',
    wompiEventsSecret: 'secret',
    wompiPublicKey: 'key',
    log: () => {},
  };

  for (const test of authContractTests) {
    const start = performance.now();
    try {
      await test.run(mockCtx);
      const duration = Math.round(performance.now() - start);
      console.log(`  ✓ [PASS] [${test.id}] ${test.name} (${duration}ms)`);
      passed++;
    } catch (err: unknown) {
      const duration = Math.round(performance.now() - start);
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`  ✗ [FAIL] [${test.id}] ${test.name} (${duration}ms)`);
      console.error(`     Error: ${msg}`);
      failed++;
    }
  }

  console.log('\n------------------------------------------------------------');
  console.log(`Passed: ${passed} | Failed: ${failed} | Total: ${authContractTests.length}`);
  console.log('============================================================\n');

  return failed === 0;
}

// Auto-run if executed directly via tsx
if (
  process.argv[1]?.includes('auth-contract.test') ||
  import.meta.url.endsWith(process.argv[1] || '')
) {
  runAllContractTests().then((ok) => {
    if (!ok) process.exit(1);
  });
}
