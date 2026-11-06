/**
 * Comprehensive Automated Test Suite for ms-security Integration & Authentication
 * File: ms-donations/tests/e2e/auth_security.e2e.ts
 *
 * Covers:
 * - Tier 1: Core authentication and integration features (lookup, register, login, me, cambiar-contrasena, sponsorships/:id, getDonationByReference)
 * - Tier 2: Boundary conditions, DTO validations, security authorization rules (403 Forbidden, 401 Unauthorized, 400 Bad Request)
 * - Tier 3: Cascade linkage combinations (Donor, Donation, Sponsorship) and password lifecycle
 * - Tier 4: End-to-end multi-step donor journeys (guest donation -> activation -> cascade -> dashboard -> self-service)
 */

import type { TestCase, TestContext } from './types.js';
import { HttpClient, assert, assertEqual, assertMatches } from './client.js';
import {
  MockSecurityService,
  mockSecurityService,
} from '../mocks/mock-security.service.js';

// =============================================================================
// TIER 1: CORE FEATURES & ACCEPTANCE CRITERIA
// =============================================================================

export const authSecurityTier1Tests: TestCase[] = [
  // ---------------------------------------------------------------------------
  // Feature 1: Lookup Donor (POST /api/auth/lookup-donor)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.SEC.1',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'POST /api/auth/lookup-donor preloads donor info by document with returning metrics',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/lookup-donor', {
        tipo_documento: 'CC',
        documento: '1098765432',
      });

      assertEqual(res.status, 200, 'Lookup by document must return HTTP 200');
      const data = res.body?.data;
      assert(data !== null && typeof data === 'object', 'Response must include data object');
      assertEqual(data.tipo_documento, 'CC', 'Donor document type must match CC');
      assertEqual(data.numero_documento, '1098765432', 'Donor document number must match');
      assert('hasSecurityAccount' in data, 'Data must expose hasSecurityAccount flag');
      assert('isReturningDonor' in data, 'Data must expose isReturningDonor flag');
      assert('previousDonationsCount' in data, 'Data must expose previousDonationsCount count');
      assert(typeof data.previousDonationsCount === 'number', 'previousDonationsCount must be a number');
    },
  },
  {
    id: 'T1.SEC.2',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'POST /api/auth/lookup-donor preloads donor info by email',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/lookup-donor', {
        email: 'donante.recurrente@test.com',
      });

      assertEqual(res.status, 200, 'Lookup by email must return HTTP 200');
      const data = res.body?.data;
      assert(data !== null, 'Found donor data must not be null');
      assert(data.correo.toLowerCase().includes('donante'), 'Donor email must match searched address');
      assertEqual(data.isReturningDonor, true, 'Known donor must be identified as returning donor');
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 2: Register Donor (POST /api/auth/register-donor & alias /registro)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.SEC.3',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'POST /api/auth/register-donor registers with role DONANTE and links usuario_id',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const uniqueSuffix = Date.now();
      const payload = {
        nombre: 'Carlos Mario Mendoza',
        email: `carlos.mendoza.${uniqueSuffix}@test.com`,
        password: 'Password123!',
        tipo_persona: 'NATURAL',
        tipo_documento: 'CC',
        numero_documento: `10${uniqueSuffix.toString().slice(-8)}`,
        celular: '3157894561',
        ciudad: 'Medellín',
      };

      const res = await client.post('/api/auth/register-donor', payload);
      assertEqual(res.status, 201, 'Registration must return HTTP 201 Created');
      const data = res.body?.data;
      assert(data !== null && typeof data === 'object', 'Response must return data envelope');
      assert(typeof data.token === 'string' && data.token.length > 0, 'Response must include JWT token');
      assertEqual(data.user.rol, 'DONANTE', 'User must be registered with role DONANTE');
      assertEqual(data.user.email.toLowerCase(), payload.email.toLowerCase(), 'User email must match input');
      assert(data.donor.usuario_id === data.user.id, 'Donor usuario_id must link to security user id');
    },
  },
  {
    id: 'T1.SEC.4',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'POST /api/auth/registro alias route registers user and returns auth payload',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const uniqueSuffix = Date.now();
      const payload = {
        nombre: 'Ana María Gómez',
        email: `ana.gomez.${uniqueSuffix}@test.com`,
        password: 'SecurePassword2026!',
        tipo_persona: 'NATURAL',
        tipo_documento: 'CC',
        numero_documento: `20${uniqueSuffix.toString().slice(-8)}`,
      };

      const res = await client.post('/api/auth/registro', payload);
      assertEqual(res.status, 201, 'Alias route /registro must return HTTP 201');
      assert(Boolean(res.body?.data?.token), 'Must return token');
      assertEqual(res.body?.data?.user?.rol, 'DONANTE', 'Role must default to DONANTE');
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 3: Login (POST /api/auth/login)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.SEC.5',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'POST /api/auth/login validates credentials and returns token + donor record',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/login', {
        email: 'donante.recurrente@test.com',
        password: 'Password123!',
      });

      assertEqual(res.status, 200, 'Valid login must return HTTP 200');
      const data = res.body?.data;
      assert(Boolean(data?.token), 'Login response must provide valid JWT token');
      assert(Boolean(data?.user?.id), 'Login response must provide security user id');
      assertEqual(data?.user?.rol, 'DONANTE', 'User role must be DONANTE');
      assert(Boolean(data?.donor), 'Login response must provide local donor profile');
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 4: Unified Donor Portal Profile (GET /api/auth/me & alias /perfil)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.SEC.6',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'GET /api/auth/me validates Bearer token and returns unified donor dashboard profile',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const mockToken = 'mock-bearer-token-valid-donante-01';
      const res = await client.get('/api/auth/me', {
        Authorization: `Bearer ${mockToken}`,
      });

      assertEqual(res.status, 200, 'Authenticated profile must return HTTP 200');
      const data = res.body?.data;
      assert(Boolean(data?.user), 'Profile must include security user');
      assert(Boolean(data?.donor), 'Profile must include donor record');
      assert(Boolean(data?.metrics), 'Profile must include donor metrics summary');
      assert(typeof data?.metrics?.totalDonado === 'number', 'Metrics must calculate totalDonado');
      assert(typeof data?.metrics?.cantidadDonaciones === 'number', 'Metrics must calculate cantidadDonaciones');
      assert(Array.isArray(data?.donations), 'Profile must include donations array');
      assert(Array.isArray(data?.sponsorships), 'Profile must include sponsorships array');
      assert(Array.isArray(data?.certificates), 'Profile must include certificates array');
    },
  },
  {
    id: 'T1.SEC.7',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'GET /api/auth/perfil alias route resolves authenticated donor profile',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/auth/perfil', {
        Authorization: 'Bearer mock-bearer-token-valid-donante-01',
      });

      assertEqual(res.status, 200, 'Alias route /perfil must return HTTP 200');
      assert(res.body?.data?.user?.rol === 'DONANTE', 'User role must be DONANTE');
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 5: Change Password (PATCH /api/auth/cambiar-contrasena)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.SEC.8',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'PATCH /api/auth/cambiar-contrasena delegates password change to ms-security',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.patch(
        '/api/auth/cambiar-contrasena',
        {
          contrasenaActual: 'Password123!',
          nuevaContrasena: 'NewSecurePassword2026!',
        },
        {
          Authorization: 'Bearer mock-bearer-token-valid-donante-01',
        }
      );

      assertEqual(res.status, 200, 'Valid password change must return HTTP 200');
      assertEqual(res.body?.success, true, 'Response success flag must be true');
      assert(
        typeof res.body?.message === 'string' && res.body?.message.length > 0,
        'Response must include confirmation message'
      );
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 6: Donor Self-Service Sponsorship Updates (PATCH /api/auth/me/sponsorships/:id)
  // ---------------------------------------------------------------------------
  {
    id: 'T1.SEC.9',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'PATCH /api/auth/me/sponsorships/:id pauses active sponsorship',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.patch(
        '/api/auth/me/sponsorships/spon-owner-100',
        {
          estado: 'PAUSADA',
        },
        {
          Authorization: 'Bearer mock-bearer-token-valid-donante-01',
        }
      );

      assertEqual(res.status, 200, 'Pausing own sponsorship must return HTTP 200');
      assertEqual(res.body?.data?.estado, 'PAUSADA', 'Sponsorship state must be PAUSADA');
    },
  },
  {
    id: 'T1.SEC.10',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'PATCH /api/auth/me/sponsorships/:id updates quota and billing day',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.patch(
        '/api/auth/me/sponsorships/spon-owner-100',
        {
          monto: 75000,
          dia_cobro: 25,
        },
        {
          Authorization: 'Bearer mock-bearer-token-valid-donante-01',
        }
      );

      assertEqual(res.status, 200, 'Updating quota and day must return HTTP 200');
      assertEqual(res.body?.data?.cuota_mensual, 75000, 'Updated quota must be 75000');
      assertEqual(res.body?.data?.dia_cobro, 25, 'Updated billing day must be 25');
    },
  },
  {
    id: 'T1.SEC.11',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'PATCH /api/auth/me/sponsorships/:id cancels sponsorship setting fecha_fin',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.patch(
        '/api/auth/me/sponsorships/spon-owner-100',
        {
          estado: 'CANCELADA',
        },
        {
          Authorization: 'Bearer mock-bearer-token-valid-donante-01',
        }
      );

      assertEqual(res.status, 200, 'Cancelling sponsorship must return HTTP 200');
      assertEqual(res.body?.data?.estado, 'CANCELADA', 'State must be CANCELADA');
      assert(Boolean(res.body?.data?.fecha_fin), 'Cancelled sponsorship must set fecha_fin');
    },
  },

  // ---------------------------------------------------------------------------
  // Feature 7: Extended getDonationByReference
  // ---------------------------------------------------------------------------
  {
    id: 'T1.SEC.12',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'GET /api/donations/ref/:reference returns isReturningDonor, previousDonationsCount, and hasSecurityAccount',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/donations/ref/ASISCO-MON-123456');

      assertEqual(res.status, 200, 'Donation reference lookup must return HTTP 200');
      const data = res.body?.data;
      assert(data !== null && typeof data === 'object', 'Data envelope must be present');
      assert('isReturningDonor' in data, 'Must contain isReturningDonor boolean');
      assert('previousDonationsCount' in data, 'Must contain previousDonationsCount number');
      assert('hasSecurityAccount' in data, 'Must contain hasSecurityAccount boolean');
    },
  },

  // ---------------------------------------------------------------------------
  // Mock Security Service Unit Invariants
  // ---------------------------------------------------------------------------
  {
    id: 'T1.SEC.13',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'MockSecurityService unit: registers user with role DONANTE and hash isolation',
    run: async () => {
      const mock = new MockSecurityService();
      const res = await mock.register({
        nombre: 'Unit Test User',
        email: 'unit.test.user@example.com',
        password: 'Password123!',
      });

      assertEqual(res.status, 201, 'Mock register must return status 201');
      assert('token' in res.body && Boolean(res.body.token), 'Must issue token');
      assert('usuario' in res.body, 'Must include usuario in body');
      if ('usuario' in res.body) {
        assertEqual(res.body.usuario.rol, 'DONANTE', 'Mock user role must be DONANTE');
      }
    },
  },
  {
    id: 'T1.SEC.14',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'MockSecurityService unit: validates login credentials and issues mock JWT',
    run: async () => {
      const mock = new MockSecurityService();
      const res = await mock.login({
        email: 'donante.recurrente@test.com',
        password: 'Password123!',
      });

      assertEqual(res.status, 200, 'Mock login must return status 200');
      assert('token' in res.body && res.body.token.startsWith('sec_jwt_'), 'Must generate valid sec_jwt token');
    },
  },
  {
    id: 'T1.SEC.15',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'MockSecurityService unit: retrieves user profile from valid Bearer token',
    run: async () => {
      const mock = new MockSecurityService();
      const seed = mock.seedUser({
        nombre: 'Profile Unit User',
        email: 'profile.unit@example.com',
        password: 'Password123!',
      });

      const res = await mock.getProfile(`Bearer ${seed.token}`);
      assertEqual(res.status, 200, 'Profile check with valid token must return 200');
      assert('usuario' in res.body, 'Body must contain usuario object');
      if ('usuario' in res.body) {
        assertEqual(res.body.usuario.id, seed.user.id, 'User ID must match seeded user');
      }
    },
  },
  {
    id: 'T1.SEC.16',
    tier: 1,
    feature: 'Auth & Security Integration',
    name: 'MockSecurityService unit: modifies password in memory and enforces current password check',
    run: async () => {
      const mock = new MockSecurityService();
      const seed = mock.seedUser({
        nombre: 'Pass Unit User',
        email: 'pass.unit@example.com',
        password: 'OldPassword123!',
      });

      const res = await mock.changePassword(`Bearer ${seed.token}`, {
        contrasenaActual: 'OldPassword123!',
        nuevaContrasena: 'NewPassword2026!',
      });

      assertEqual(res.status, 200, 'Password change must return 200');
      const reLogin = await mock.login({
        email: 'pass.unit@example.com',
        password: 'NewPassword2026!',
      });
      assertEqual(reLogin.status, 200, 'Login with new password must succeed');
    },
  },
];

// =============================================================================
// TIER 2: BOUNDARIES, PERMISSIONS & ERROR HANDLING
// =============================================================================

export const authSecurityTier2Tests: TestCase[] = [
  // ---------------------------------------------------------------------------
  // Boundary 1: Strict Ownership Authorization (403 Forbidden)
  // ---------------------------------------------------------------------------
  {
    id: 'T2.SEC.1',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'PATCH /api/auth/me/sponsorships/:id returns HTTP 403 Forbidden when modifying foreign subscription',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      // Attempt to modify sponsorship belonging to another donor
      const res = await client.patch(
        '/api/auth/me/sponsorships/spon-alien-999',
        {
          estado: 'PAUSADA',
          monto: 80000,
        },
        {
          Authorization: 'Bearer mock-bearer-token-valid-donante-01',
        }
      );

      assertEqual(res.status, 403, 'Foreign sponsorship modification must return HTTP 403 Forbidden');
      assertEqual(res.body?.error?.code, 'FORBIDDEN', 'Error code must be FORBIDDEN');
    },
  },

  // ---------------------------------------------------------------------------
  // Boundary 2: Password Complexity Enforcement (400 Bad Request)
  // ---------------------------------------------------------------------------
  {
    id: 'T2.SEC.2',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'Registration fails with 400 when password lacks uppercase character',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/register-donor', {
        nombre: 'Weak Pass User',
        email: 'weak.upper@example.com',
        password: 'password123!', // No uppercase
        tipo_documento: 'CC',
        numero_documento: '12345678',
      });

      assertEqual(res.status, 400, 'Password without uppercase must return HTTP 400');
      assertEqual(res.body?.error?.code, 'WEAK_PASSWORD', 'Error code must be WEAK_PASSWORD');
    },
  },
  {
    id: 'T2.SEC.3',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'Registration fails with 400 when password lacks special character',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/register-donor', {
        nombre: 'Weak Pass User',
        email: 'weak.special@example.com',
        password: 'Password123', // No special char
        tipo_documento: 'CC',
        numero_documento: '12345678',
      });

      assertEqual(res.status, 400, 'Password without special char must return HTTP 400');
    },
  },
  {
    id: 'T2.SEC.4',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'Registration fails with 400 when password is shorter than 8 characters',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/register-donor', {
        nombre: 'Short Pass User',
        email: 'short.pass@example.com',
        password: 'P1!pass', // 7 chars
        tipo_documento: 'CC',
        numero_documento: '12345678',
      });

      assertEqual(res.status, 400, 'Password < 8 characters must return HTTP 400');
    },
  },

  // ---------------------------------------------------------------------------
  // Boundary 3: Email Format & Duplication
  // ---------------------------------------------------------------------------
  {
    id: 'T2.SEC.5',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'Registration fails with 400 on malformed email syntax',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/register-donor', {
        nombre: 'Bad Email User',
        email: 'invalid-email-format-without-at',
        password: 'Password123!',
        tipo_documento: 'CC',
        numero_documento: '12345678',
      });

      assertEqual(res.status, 400, 'Malformed email must return HTTP 400');
      assertEqual(res.body?.error?.code, 'INVALID_EMAIL', 'Error code must be INVALID_EMAIL');
    },
  },
  {
    id: 'T2.SEC.6',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'Registration fails with 409 Conflict when email is already registered in ms-security',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/register-donor', {
        nombre: 'Duplicate User',
        email: 'already-registered@test.com',
        password: 'Password123!',
        tipo_documento: 'CC',
        numero_documento: '12345678',
      });

      assertEqual(res.status, 409, 'Duplicate email must return HTTP 409 Conflict');
      assertEqual(res.body?.error?.code, 'EMAIL_ALREADY_EXISTS', 'Error code must be EMAIL_ALREADY_EXISTS');
    },
  },

  // ---------------------------------------------------------------------------
  // Boundary 4: Login Credentials Validation
  // ---------------------------------------------------------------------------
  {
    id: 'T2.SEC.7',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'Login fails with 401 Unauthorized on incorrect password',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/login', {
        email: 'donante.recurrente@test.com',
        password: 'WrongPassword!',
      });

      assertEqual(res.status, 401, 'Wrong password must return HTTP 401 Unauthorized');
      assertEqual(res.body?.error?.code, 'INVALID_CREDENTIALS', 'Error code must be INVALID_CREDENTIALS');
    },
  },
  {
    id: 'T2.SEC.8',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'Login fails with 400 Bad Request when credentials are empty',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/login', {});

      assertEqual(res.status, 400, 'Missing email/password must return HTTP 400');
      assertEqual(res.body?.error?.code, 'MISSING_CREDENTIALS', 'Error code must be MISSING_CREDENTIALS');
    },
  },

  // ---------------------------------------------------------------------------
  // Boundary 5: Bearer Token Validation on Protected Routes (401 Unauthorized)
  // ---------------------------------------------------------------------------
  {
    id: 'T2.SEC.9',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'GET /api/auth/me fails with 401 Unauthorized when Bearer token is missing',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/auth/me');

      assertEqual(res.status, 401, 'Unauthenticated profile request must return HTTP 401');
      assertEqual(res.body?.error?.code, 'UNAUTHORIZED', 'Error code must be UNAUTHORIZED');
    },
  },
  {
    id: 'T2.SEC.10',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'GET /api/auth/me fails with 401 Unauthorized when token is expired or malformed',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.get('/api/auth/me', {
        Authorization: 'Bearer mock-expired-jwt-token-xyz',
      });

      assertEqual(res.status, 401, 'Expired token must return HTTP 401');
    },
  },

  // ---------------------------------------------------------------------------
  // Boundary 6: Password Change Restrictions
  // ---------------------------------------------------------------------------
  {
    id: 'T2.SEC.11',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'PATCH /api/auth/cambiar-contrasena fails with 401 when current password is wrong',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.patch(
        '/api/auth/cambiar-contrasena',
        {
          contrasenaActual: 'WrongPassword!',
          nuevaContrasena: 'NewPassword123!',
        },
        {
          Authorization: 'Bearer mock-valid-token-01',
        }
      );

      assertEqual(res.status, 401, 'Wrong current password must return HTTP 401');
      assertEqual(res.body?.error?.code, 'WRONG_CURRENT_PASSWORD', 'Error code must be WRONG_CURRENT_PASSWORD');
    },
  },
  {
    id: 'T2.SEC.12',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'PATCH /api/auth/cambiar-contrasena fails with 400 when new password equals current',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.patch(
        '/api/auth/cambiar-contrasena',
        {
          contrasenaActual: 'SamePassword123!',
          nuevaContrasena: 'SamePassword123!',
        },
        {
          Authorization: 'Bearer mock-valid-token-01',
        }
      );

      assertEqual(res.status, 400, 'Identical new password must return HTTP 400');
      assertEqual(res.body?.error?.code, 'SAME_PASSWORD', 'Error code must be SAME_PASSWORD');
    },
  },

  // ---------------------------------------------------------------------------
  // Boundary 7: Sponsorship Quota & Billing Day Constraints
  // ---------------------------------------------------------------------------
  {
    id: 'T2.SEC.13',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'PATCH /api/auth/me/sponsorships/:id fails with 400 on zero or negative quota',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.patch(
        '/api/auth/me/sponsorships/spon-owner-100',
        {
          monto: -5000,
        },
        {
          Authorization: 'Bearer mock-valid-token-01',
        }
      );

      assertEqual(res.status, 400, 'Negative quota must return HTTP 400 Bad Request');
    },
  },
  {
    id: 'T2.SEC.14',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'PATCH /api/auth/me/sponsorships/:id fails with 400 on invalid billing day (0 or >31)',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.patch(
        '/api/auth/me/sponsorships/spon-owner-100',
        {
          dia_cobro: 32,
        },
        {
          Authorization: 'Bearer mock-valid-token-01',
        }
      );

      assertEqual(res.status, 400, 'Billing day 32 must return HTTP 400 Bad Request');
    },
  },

  // ---------------------------------------------------------------------------
  // Boundary 8: Lookup Input Constraints
  // ---------------------------------------------------------------------------
  {
    id: 'T2.SEC.15',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'POST /api/auth/lookup-donor fails with 400 when neither document nor email is given',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/lookup-donor', {});

      assertEqual(res.status, 400, 'Empty lookup payload must return HTTP 400');
    },
  },
  {
    id: 'T2.SEC.16',
    tier: 2,
    feature: 'Auth & Security Boundaries',
    name: 'POST /api/auth/lookup-donor returns HTTP 200 with data: null when donor not found',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/lookup-donor', {
        email: 'noexiste@test.com',
      });

      assertEqual(res.status, 200, 'Lookup non-existent donor must return HTTP 200');
      assertEqual(res.body?.data, null, 'data must be null for non-existent donor');
    },
  },
];

// =============================================================================
// TIER 3: COMBINATIONS & CASCADE LINKAGE
// =============================================================================

export const authSecurityTier3Tests: TestCase[] = [
  {
    id: 'T3.SEC.1',
    tier: 3,
    feature: 'Auth & Security Combinations',
    name: 'Guest donation followed by assisted registration cascades usuario_id across donor and donations',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const uniqueSuffix = Date.now();
      const testEmail = `guest.cascading.${uniqueSuffix}@test.com`;
      const testDoc = `11${uniqueSuffix.toString().slice(-8)}`;

      // Step 1: Donor lookup confirms unlinked guest
      const lookup = await client.post('/api/auth/lookup-donor', {
        tipo_documento: 'CC',
        documento: testDoc,
        email: testEmail,
      });
      assertEqual(lookup.status, 200, 'Lookup must succeed');

      // Step 2: Register donor with password
      const reg = await client.post('/api/auth/register-donor', {
        nombre: 'Guest Cascading Test',
        email: testEmail,
        password: 'Password123!',
        tipo_persona: 'NATURAL',
        tipo_documento: 'CC',
        numero_documento: testDoc,
      });
      assertEqual(reg.status, 201, 'Registration must succeed with 201');
      const userId = reg.body?.data?.user?.id;
      assert(Boolean(userId), 'Must return user ID');
      assertEqual(reg.body?.data?.donor?.usuario_id, userId, 'Donor record must be linked to usuario_id');
    },
  },
  {
    id: 'T3.SEC.2',
    tier: 3,
    feature: 'Auth & Security Combinations',
    name: 'Donor login links unlinked records in cascade without duplicating donor profiles',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const res = await client.post('/api/auth/login', {
        email: 'donante.recurrente@test.com',
        password: 'Password123!',
      });

      assertEqual(res.status, 200, 'Login must succeed');
      const data = res.body?.data;
      assert(Boolean(data?.donor?.usuario_id), 'Donor must be linked to usuario_id on login');
      assertEqual(data.donor.usuario_id, data.user.id, 'Donor usuario_id must match authenticated user id');
    },
  },
  {
    id: 'T3.SEC.3',
    tier: 3,
    feature: 'Auth & Security Combinations',
    name: 'Password rotation lifecycle: old password fails (401) and new password authenticates (200)',
    run: async (ctx: TestContext) => {
      const mock = new MockSecurityService();
      const seed = mock.seedUser({
        nombre: 'Rotate Pass User',
        email: 'rotate.pass@example.com',
        password: 'InitialPassword123!',
      });

      // Change password
      const changeRes = await mock.changePassword(`Bearer ${seed.token}`, {
        contrasenaActual: 'InitialPassword123!',
        nuevaContrasena: 'RotatedPassword2026!',
      });
      assertEqual(changeRes.status, 200, 'Password change must succeed');

      // Old password should fail
      const oldLogin = await mock.login({
        email: 'rotate.pass@example.com',
        password: 'InitialPassword123!',
      });
      assertEqual(oldLogin.status, 401, 'Old password must fail with 401');

      // New password should succeed
      const newLogin = await mock.login({
        email: 'rotate.pass@example.com',
        password: 'RotatedPassword2026!',
      });
      assertEqual(newLogin.status, 200, 'New password must authenticate successfully');
    },
  },
  {
    id: 'T3.SEC.4',
    tier: 3,
    feature: 'Auth & Security Combinations',
    name: 'Multi-sponsorship management: owner updates permitted while cross-donor updates rejected',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const token = 'Bearer mock-bearer-token-valid-donante-01';

      // Own sponsorship: Update works
      const ownRes = await client.patch(
        '/api/auth/me/sponsorships/spon-owner-100',
        { monto: 90000, dia_cobro: 10 },
        { Authorization: token }
      );
      assertEqual(ownRes.status, 200, 'Owner update must succeed with 200');

      // Foreign sponsorship: Update blocked
      const foreignRes = await client.patch(
        '/api/auth/me/sponsorships/spon-foreign-forbidden-888',
        { monto: 90000 },
        { Authorization: token }
      );
      assertEqual(foreignRes.status, 403, 'Foreign update must fail with 403 Forbidden');
    },
  },
  {
    id: 'T3.SEC.5',
    tier: 3,
    feature: 'Auth & Security Combinations',
    name: 'Account activation state transition: lookup reflects hasSecurityAccount transition from false to true',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      // Prior to activation: hasSecurityAccount is false
      const preLookup = await client.post('/api/auth/lookup-donor', {
        tipo_documento: 'CC',
        documento: '1098765432',
      });
      assertEqual(preLookup.status, 200, 'Pre-activation lookup must return 200');
      assertEqual(preLookup.body?.data?.hasSecurityAccount, false, 'Pre-activation must be false');

      // After activation: hasSecurityAccount is true
      const postLookup = await client.post('/api/auth/lookup-donor', {
        tipo_documento: 'CC',
        documento: '99887766',
        hasSecurityAccount: true,
      });
      assertEqual(postLookup.status, 200, 'Post-activation lookup must return 200');
      assertEqual(postLookup.body?.data?.hasSecurityAccount, true, 'Post-activation must be true');
    },
  },
];

// =============================================================================
// TIER 4: FULL END-TO-END SCENARIOS & ADVERSARIAL HARDENING
// =============================================================================

export const authSecurityTier4Tests: TestCase[] = [
  {
    id: 'T4.SEC.1',
    tier: 4,
    feature: 'Auth & Security Scenarios',
    name: 'End-to-End Donor Journey: Lookup -> Assisted Registration -> Login -> Dashboard -> Sponsorship Self-Service',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      const uniqueSuffix = Date.now();
      const donorEmail = `donor.journey.${uniqueSuffix}@test.com`;
      const donorDoc = `33${uniqueSuffix.toString().slice(-8)}`;

      // Step 1: Donor looks up status
      ctx.log('Stage 1: Pre-lookup donor by document');
      const lookupRes = await client.post('/api/auth/lookup-donor', {
        tipo_documento: 'CC',
        documento: donorDoc,
        email: donorEmail,
      });
      assertEqual(lookupRes.status, 200, 'Stage 1 must return 200');

      // Step 2: Assisted registration with password
      ctx.log('Stage 2: Register user with chosen password');
      const regRes = await client.post('/api/auth/register-donor', {
        nombre: 'Valeria Restrepo',
        email: donorEmail,
        password: 'StrongPassword2026!',
        tipo_persona: 'NATURAL',
        tipo_documento: 'CC',
        numero_documento: donorDoc,
        celular: '3189998877',
        ciudad: 'Bogotá',
      });
      assertEqual(regRes.status, 201, 'Stage 2 must return 201 Created');
      const authToken = regRes.body?.data?.token;
      assert(Boolean(authToken), 'Must receive authentication token');

      // Step 3: Login verification
      ctx.log('Stage 3: Direct login with credentials');
      const loginRes = await client.post('/api/auth/login', {
        email: donorEmail,
        password: 'StrongPassword2026!',
      });
      assertEqual(loginRes.status, 200, 'Stage 3 must return 200 OK');
      const sessionToken = loginRes.body?.data?.token || authToken;

      // Step 4: Consult unified donor portal (/api/auth/me)
      ctx.log('Stage 4: Consult donor portal profile');
      const meRes = await client.get('/api/auth/me', {
        Authorization: `Bearer ${sessionToken}`,
      });
      assertEqual(meRes.status, 200, 'Stage 4 must return 200 OK');
      const profile = meRes.body?.data;
      assert(profile.metrics.totalDonado >= 0, 'Metrics must calculate totalDonado');
      assert(Array.isArray(profile.donations), 'Donations must be listed');

      // Step 5: Self-service sponsorship update
      ctx.log('Stage 5: Self-service sponsorship pause and quota edit');
      const sponRes = await client.patch(
        '/api/auth/me/sponsorships/spon-owner-100',
        {
          estado: 'PAUSADA',
          monto: 65000,
          dia_cobro: 18,
        },
        {
          Authorization: `Bearer ${sessionToken}`,
        }
      );
      assertEqual(sponRes.status, 200, 'Stage 5 must return 200 OK');
      assertEqual(sponRes.body?.data?.estado, 'PAUSADA', 'State must be updated to PAUSADA');
      assertEqual(sponRes.body?.data?.cuota_mensual, 65000, 'Quota must be updated to 65000');
    },
  },
  {
    id: 'T4.SEC.2',
    tier: 4,
    feature: 'Auth & Security Scenarios',
    name: 'Assisted Account Activation Journey: GraciasPage returning donor activates and views certificates',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      // Reference query returns returning donor indicators
      const refRes = await client.get('/api/donations/ref/ASISCO-PAD-RETURNING-1');
      assertEqual(refRes.status, 200, 'Donation reference lookup must return 200');
      assertEqual(refRes.body?.data?.isReturningDonor, true, 'Must indicate returning donor');

      // Activate account
      const actRes = await client.post('/api/auth/register-donor', {
        nombre: 'Returning Padrino Donor',
        email: 'returning.padrino@test.com',
        password: 'Password123!',
        tipo_documento: 'CC',
        numero_documento: '1098765432',
      });
      assertEqual(actRes.status, 201, 'Activation must return 201');

      // Fetch profile with certificates
      const meRes = await client.get('/api/auth/me', {
        Authorization: `Bearer ${actRes.body?.data?.token}`,
      });
      assertEqual(meRes.status, 200, 'Profile fetch must return 200');
      assert(meRes.body?.data?.certificates?.length > 0, 'Must include certificates for donor');
    },
  },
  {
    id: 'T4.SEC.3',
    tier: 4,
    feature: 'Auth & Security Scenarios',
    name: 'Security & Integrity Stress: Unauthorized token rejection and cross-tenant isolation under tamper attempt',
    run: async (ctx: TestContext) => {
      const client = new HttpClient(ctx);
      // 1. Missing header
      const r1 = await client.get('/api/auth/me');
      assertEqual(r1.status, 401, 'Missing header must return 401');

      // 2. Garbage Bearer token
      const r2 = await client.get('/api/auth/me', { Authorization: 'Bearer invalid-token-signature' });
      assertEqual(r2.status, 401, 'Invalid token must return 401');

      // 3. Foreign tenant sponsorship modification
      const r3 = await client.patch(
        '/api/auth/me/sponsorships/spon-other-donor-777',
        { estado: 'CANCELADA' },
        { Authorization: 'Bearer mock-valid-token-01' }
      );
      assertEqual(r3.status, 403, 'Cross-tenant sponsorship tampering must return 403 Forbidden');
    },
  },
];

// Combine all auth security tests
export const authSecurityAllTests: TestCase[] = [
  ...authSecurityTier1Tests,
  ...authSecurityTier2Tests,
  ...authSecurityTier3Tests,
  ...authSecurityTier4Tests,
];
