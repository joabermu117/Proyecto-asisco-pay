/**
/**
 * Mock Security Service & In-Memory Adapter for ms-security
 *
 * Implements deterministic in-memory user store and authentication logic matching
 * the ms-security microservice contract (POST /api/auth/registro, POST /api/auth/login,
 * GET /api/auth/perfil, PATCH /api/auth/cambiar-contrasena).
 *
 * Provides:
 * 1. MockSecurityService: Class for direct programmatic manipulation and verification
 * 2. installSecurityMockFetch(): Global fetch interceptor for transparent offline execution
 * 3. restoreSecurityMockFetch(): Cleans up the global fetch interceptor
 */

export interface SecurityUserRecord {
  id: string;
  nombre: string;
  email: string;
  passwordHash: string;
  rol: 'DONANTE' | 'ADMINISTRADOR' | 'COLABORADOR' | string;
  documento?: string;
  tipo_documento?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityRegisterInput {
  // Real ms-security contract fields
  nombres?: string;
  apellidos?: string;
  numero_identificacion?: string;
  correo_usuario?: string;
  contraseña_usuario?: string;
  // Legacy / ms-donations fields
  nombre?: string;
  email?: string;
  password?: string;
  rol?: string;
  documento?: string;
  tipo_documento?: string;
  [key: string]: unknown;
}

export interface SecurityLoginInput {
  // Real ms-security contract fields
  correo_usuario?: string;
  contraseña_usuario?: string;
  // Legacy / ms-donations fields
  email?: string;
  identificador?: string;
  password?: string;
  [key: string]: unknown;
}

export interface SecurityChangePasswordInput {
  // Real ms-security contract fields
  contraseña_actual?: string;
  nueva_contraseña?: string;
  // Legacy / ms-donations fields
  contrasenaActual?: string;
  passwordActual?: string;
  nuevaContrasena?: string;
  nuevaPassword?: string;
  [key: string]: unknown;
}

export interface SecurityAuthResponse {
  token: string;
  id_usuario?: number;
  correo_usuario?: string;
  nombres?: string;
  apellidos?: string;
  numero_identificacion?: string;
  rol?: string;
  creado_en?: string;
  usuario: {
    id: string;
    id_usuario?: number;
    nombre: string;
    nombres?: string;
    apellidos?: string;
    email: string;
    correo_usuario?: string;
    rol: string;
    roles?: string[];
    documento?: string;
    numero_identificacion?: string;
    tipo_documento?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface SecurityProfileResponse {
  id_usuario?: number;
  correo_usuario?: string;
  nombres?: string;
  apellidos?: string;
  tipo_documento?: string;
  numero_identificacion?: string;
  roles?: Array<{ id_rol: number; nombre_rol: string }>;
  usuario?: {
    id: string;
    id_usuario?: number;
    nombre: string;
    email: string;
    correo_usuario?: string;
    rol: string;
    roles?: string[];
    documento?: string;
    numero_identificacion?: string;
    tipo_documento?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class MockSecurityService {
  private users: Map<string, SecurityUserRecord> = new Map(); // id -> user
  private emailIndex: Map<string, string> = new Map(); // lowercase email -> id
  private tokens: Map<string, string> = new Map(); // token -> userId
  private idCounter = 1000;

  constructor() {
    this.seedDefaultUsers();
  }

  /**
   * Resets all in-memory users and active tokens
   */
  public reset(): void {
    this.users.clear();
    this.emailIndex.clear();
    this.tokens.clear();
    this.idCounter = 1000;
    this.seedDefaultUsers();
  }

  /**
   * Populates default test fixtures
   */
  private seedDefaultUsers(): void {
    this.seedUser({
      id: 'sec-usr-default-01',
      nombre: 'Donante Recurrente Test',
      email: 'donante.recurrente@test.com',
      password: 'Password123!',
      rol: 'DONANTE',
      documento: '1098765432',
      tipo_documento: 'CC',
    });

    this.seedUser({
      id: 'sec-usr-padrino-01',
      nombre: 'Padrino Activo Test',
      email: 'padrino.activo@test.com',
      password: 'Password123!',
      rol: 'DONANTE',
      documento: '1098765433',
      tipo_documento: 'CC',
    });
  }

  /**
   * Seed a specific user into the mock database
   */
  public seedUser(input: {
    id?: string | undefined;
    nombre: string;
    email: string;
    password: string;
    rol?: string | undefined;
    documento?: string | undefined;
    tipo_documento?: string | undefined;
  }): { user: SecurityUserRecord; token: string } {
    const id = input.id || `sec-usr-${++this.idCounter}`;
    const user: SecurityUserRecord = {
      id,
      nombre: input.nombre,
      email: input.email.toLowerCase(),
      passwordHash: this.hashPassword(input.password),
      rol: input.rol || 'DONANTE',
      ...(input.documento ? { documento: input.documento } : {}),
      ...(input.tipo_documento ? { tipo_documento: input.tipo_documento } : {}),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.users.set(id, user);
    this.emailIndex.set(user.email, id);

    const token = this.generateToken(id);
    this.tokens.set(token, id);

    return { user, token };
  }

  /**
   * POST /api/auth/registro
   */
  public async register(payload: SecurityRegisterInput): Promise<{
    status: number;
    body: SecurityAuthResponse | { error: { code: string; message: string } };
  }> {
    const email = (payload.correo_usuario || payload.email || '').trim().toLowerCase();
    const password = payload.contraseña_usuario || payload.password || '';
    let nombres = (payload.nombres || '').trim();
    let apellidos = (payload.apellidos || '').trim();
    let nombre = (payload.nombre || '').trim();
    const docNum = (payload.numero_identificacion || payload.documento || '').toString().trim();

    if (!nombres && nombre) {
      const parts = nombre.split(/\s+/).filter(Boolean);
      nombres = parts.length > 1 ? parts.slice(0, -1).join(' ') : (parts[0] || 'Donante');
      apellidos = parts.length > 1 ? parts[parts.length - 1]! : 'ASISCO';
    }
    if (!nombre && (nombres || apellidos)) {
      nombre = `${nombres} ${apellidos}`.trim();
    }

    if (!nombre && !nombres) {
      return {
        status: 400,
        body: { error: { code: 'VALIDATION_ERROR', message: 'El nombre es obligatorio' } },
      };
    }

    if (!EMAIL_REGEX.test(email)) {
      return {
        status: 400,
        body: { error: { code: 'INVALID_EMAIL', message: 'El correo electrónico no es válido' } },
      };
    }

    if (!PASSWORD_REGEX.test(password)) {
      return {
        status: 400,
        body: {
          error: {
            code: 'WEAK_PASSWORD',
            message:
              'La contraseña debe tener al menos 8 caracteres e incluir mayúsculas, minúsculas, números y un carácter especial',
          },
        },
      };
    }

    if (this.emailIndex.has(email)) {
      return {
        status: 409,
        body: {
          error: {
            code: 'EMAIL_ALREADY_EXISTS',
            message: 'El correo electrónico ya se encuentra registrado',
          },
        },
      };
    }

    const { user, token } = this.seedUser({
      nombre,
      email,
      password,
      rol: payload.rol || 'DONANTE',
      ...(docNum ? { documento: docNum } : {}),
      ...(payload.tipo_documento ? { tipo_documento: String(payload.tipo_documento) } : {}),
    });

    const numericId = parseInt(user.id.replace(/\D/g, ''), 10) || 1001;

    return {
      status: 201,
      body: {
        token,
        id_usuario: numericId,
        correo_usuario: user.email,
        nombres: nombres || user.nombre,
        apellidos: apellidos || 'ASISCO',
        numero_identificacion: docNum || '1098765432',
        rol: user.rol,
        creado_en: user.createdAt,
        usuario: {
          id: user.id,
          id_usuario: numericId,
          nombre: user.nombre,
          nombres: nombres || user.nombre,
          apellidos: apellidos || 'ASISCO',
          email: user.email,
          correo_usuario: user.email,
          rol: user.rol,
          roles: [user.rol],
          ...(user.documento ? { documento: user.documento, numero_identificacion: user.documento } : {}),
          ...(user.tipo_documento ? { tipo_documento: user.tipo_documento } : {}),
        },
      },
    };
  }

  /**
   * POST /api/auth/login
   */
  public async login(payload: SecurityLoginInput): Promise<{
    status: number;
    body: SecurityAuthResponse | { error: { code: string; message: string } };
  }> {
    const email = (payload.correo_usuario || payload.email || payload.identificador || '').trim().toLowerCase();
    const password = payload.contraseña_usuario || payload.password || '';

    if (!email || !password) {
      return {
        status: 400,
        body: {
          error: {
            code: 'MISSING_CREDENTIALS',
            message: 'El correo electrónico y la contraseña son requeridos',
          },
        },
      };
    }

    const userId = this.emailIndex.get(email);
    if (!userId) {
      return {
        status: 401,
        body: {
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Credenciales inválidas',
          },
        },
      };
    }

    const user = this.users.get(userId);
    if (!user || user.passwordHash !== this.hashPassword(password)) {
      return {
        status: 401,
        body: {
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Credenciales inválidas',
          },
        },
      };
    }

    const token = this.generateToken(user.id);
    this.tokens.set(token, user.id);
    const numericId = parseInt(user.id.replace(/\D/g, ''), 10) || 1001;

    return {
      status: 200,
      body: {
        token,
        id_usuario: numericId,
        correo_usuario: user.email,
        roles: [user.rol],
        usuario: {
          id: user.id,
          id_usuario: numericId,
          nombre: user.nombre,
          email: user.email,
          correo_usuario: user.email,
          rol: user.rol,
          roles: [user.rol],
          ...(user.documento ? { documento: user.documento, numero_identificacion: user.documento } : {}),
          ...(user.tipo_documento ? { tipo_documento: user.tipo_documento } : {}),
        },
      },
    };
  }

  /**
   * GET /api/auth/perfil
   */
  public async getProfile(authHeader?: string | null): Promise<{
    status: number;
    body: SecurityProfileResponse | { error: { code: string; message: string } };
  }> {
    const token = this.extractBearerToken(authHeader);
    if (!token) {
      return {
        status: 401,
        body: {
          error: {
            code: 'UNAUTHORIZED',
            message: 'Token de autenticación no proporcionado o inválido',
          },
        },
      };
    }

    const userId = this.tokens.get(token);
    if (!userId) {
      return {
        status: 401,
        body: {
          error: {
            code: 'INVALID_TOKEN',
            message: 'Token expirado o inválido',
          },
        },
      };
    }

    const user = this.users.get(userId);
    if (!user) {
      return {
        status: 401,
        body: {
          error: {
            code: 'USER_NOT_FOUND',
            message: 'Usuario no encontrado',
          },
        },
      };
    }

    const numericId = parseInt(user.id.replace(/\D/g, ''), 10) || 1001;
    const splitName = user.nombre.split(/\s+/).filter(Boolean);
    const nombres = splitName.length > 1 ? splitName.slice(0, -1).join(' ') : (splitName[0] || 'Donante');
    const apellidos = splitName.length > 1 ? splitName[splitName.length - 1]! : 'ASISCO';

    return {
      status: 200,
      body: {
        id_usuario: numericId,
        correo_usuario: user.email,
        nombres,
        apellidos,
        tipo_documento: user.tipo_documento || 'CC',
        numero_identificacion: user.documento || '1098765432',
        roles: [{ id_rol: 3, nombre_rol: user.rol }],
        usuario: {
          id: user.id,
          id_usuario: numericId,
          nombre: user.nombre,
          email: user.email,
          correo_usuario: user.email,
          rol: user.rol,
          roles: [user.rol],
          ...(user.documento ? { documento: user.documento, numero_identificacion: user.documento } : {}),
          ...(user.tipo_documento ? { tipo_documento: user.tipo_documento } : {}),
        },
      },
    };
  }

  /**
   * PATCH /api/auth/cambiar-contrasena
   */
  public async changePassword(
    authHeader: string | null | undefined,
    payload: SecurityChangePasswordInput
  ): Promise<{
    status: number;
    body: { success: boolean; message: string; mensaje?: string } | { error: { code: string; message: string } };
  }> {
    const token = this.extractBearerToken(authHeader);
    if (!token) {
      return {
        status: 401,
        body: {
          error: {
            code: 'UNAUTHORIZED',
            message: 'Token de autenticación no proporcionado',
          },
        },
      };
    }

    const userId = this.tokens.get(token);
    if (!userId) {
      return {
        status: 401,
        body: {
          error: {
            code: 'INVALID_TOKEN',
            message: 'Token expirado o inválido',
          },
        },
      };
    }

    const user = this.users.get(userId);
    if (!user) {
      return {
        status: 404,
        body: {
          error: {
            code: 'USER_NOT_FOUND',
            message: 'Usuario no encontrado',
          },
        },
      };
    }

    const currentPass =
      payload.contraseña_actual ||
      payload.contrasenaActual ||
      payload.passwordActual ||
      '';
    const newPass =
      payload.nueva_contraseña ||
      payload.nuevaContrasena ||
      payload.nuevaPassword ||
      '';

    if (user.passwordHash !== this.hashPassword(currentPass)) {
      return {
        status: 401,
        body: {
          error: {
            code: 'WRONG_CURRENT_PASSWORD',
            message: 'La contraseña actual no es correcta',
          },
        },
      };
    }

    if (!PASSWORD_REGEX.test(newPass)) {
      return {
        status: 400,
        body: {
          error: {
            code: 'WEAK_PASSWORD',
            message:
              'La nueva contraseña debe tener al menos 8 caracteres e incluir mayúsculas, minúsculas, números y un carácter especial',
          },
        },
      };
    }

    if (currentPass === newPass) {
      return {
        status: 400,
        body: {
          error: {
            code: 'SAME_PASSWORD',
            message: 'La nueva contraseña no puede ser idéntica a la anterior',
          },
        },
      };
    }

    user.passwordHash = this.hashPassword(newPass);
    user.updatedAt = new Date().toISOString();

    return {
      status: 200,
      body: {
        success: true,
        message: 'Contraseña actualizada exitosamente',
      },
    };
  }

  public getUserByEmail(email: string): SecurityUserRecord | undefined {
    const id = this.emailIndex.get(email.toLowerCase());
    return id ? this.users.get(id) : undefined;
  }

  public getUserById(id: string): SecurityUserRecord | undefined {
    return this.users.get(id);
  }

  private extractBearerToken(authHeader?: string | null): string | null {
    if (!authHeader) return null;
    const parts = authHeader.trim().split(' ');
    if (parts.length === 2 && parts[0]?.toLowerCase() === 'bearer') {
      return parts[1] || null;
    }
    return authHeader.trim();
  }

  private generateToken(userId: string): string {
    const rand = Math.random().toString(36).substring(2, 10);
    return `sec_jwt_${userId}_${rand}_${Date.now()}`;
  }

  private hashPassword(password: string): string {
    // Deterministic in-memory simulated hash
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      hash = (hash << 5) - hash + password.charCodeAt(i);
      hash |= 0;
    }
    return `h_${hash}_${password.length}`;
  }
}

// Global singleton instance for testing
export const mockSecurityService = new MockSecurityService();

/**
 * Global fetch interceptor to redirect all calls targeting ms-security
 * to the in-memory mock service.
 */
let originalFetch: typeof globalThis.fetch | null = null;

export function installSecurityMockFetch(baseUrlPattern: string = 'proyecto-asiscoup-g1.onrender.com'): void {
  if (originalFetch !== null) {
    return; // Already installed
  }

  originalFetch = globalThis.fetch;

  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

    if (urlStr.includes(baseUrlPattern) || urlStr.includes('api/auth/')) {
      const method = (init?.method || 'GET').toUpperCase();
      const headers = new Headers(init?.headers);
      const authHeader = headers.get('Authorization') || headers.get('authorization');

      let parsedBody: any = null;
      if (init?.body) {
        try {
          parsedBody = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
        } catch {
          parsedBody = {};
        }
      }

      // Route dispatch
      if (urlStr.includes('/registro') && method === 'POST') {
        const result = await mockSecurityService.register(parsedBody || {});
        if (result.status === 201) {
          const body = result.body as any;
          // In real ms-security, POST /api/auth/registro returns RegistroResponse without token
          const registroResponse = {
            id_usuario: body.id_usuario ?? 1001,
            correo_usuario: body.correo_usuario ?? body.usuario?.email,
            nombres: body.nombres ?? body.usuario?.nombre,
            apellidos: body.apellidos ?? 'ASISCO',
            numero_identificacion: body.numero_identificacion ?? body.usuario?.documento ?? '1098765432',
            rol: body.rol ?? body.usuario?.rol ?? 'DONANTE',
            creado_en: body.creado_en ?? new Date().toISOString(),
          };
          return new Response(JSON.stringify(registroResponse), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify(result.body), {
          status: result.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (urlStr.includes('/login') && method === 'POST') {
        const result = await mockSecurityService.login(parsedBody || {});
        if (result.status === 200) {
          const body = result.body as any;
          const loginResponse = {
            token: body.token,
            usuario: {
              id_usuario: body.id_usuario ?? 1001,
              correo_usuario: body.correo_usuario ?? body.usuario?.email,
              roles: body.roles ?? body.usuario?.roles ?? ['DONANTE'],
            },
          };
          return new Response(JSON.stringify(loginResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify(result.body), {
          status: result.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (urlStr.includes('/perfil') && method === 'GET') {
        const result = await mockSecurityService.getProfile(authHeader);
        if (result.status === 200) {
          const body = result.body as any;
          const perfilResponse = {
            id_usuario: body.id_usuario ?? 1001,
            correo_usuario: body.correo_usuario ?? body.usuario?.email,
            nombres: body.nombres ?? body.usuario?.nombre,
            apellidos: body.apellidos ?? 'ASISCO',
            tipo_documento: body.tipo_documento ?? body.usuario?.tipo_documento ?? 'CC',
            numero_identificacion: body.numero_identificacion ?? body.usuario?.documento ?? '1098765432',
            roles: body.roles ?? [{ id_rol: 3, nombre_rol: body.usuario?.rol || 'DONANTE' }],
            usuario: body.usuario,
          };
          return new Response(JSON.stringify(perfilResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify(result.body), {
          status: result.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (urlStr.includes('/cambiar-contrasena') && method === 'PATCH') {
        const result = await mockSecurityService.changePassword(authHeader, parsedBody || {});
        if (result.status === 200) {
          return new Response(
            JSON.stringify({
              mensaje: 'Contraseña actualizada exitosamente',
              message: 'Contraseña actualizada exitosamente',
            }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }
          );
        }
        return new Response(JSON.stringify(result.body), {
          status: result.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    if (originalFetch) {
      return originalFetch(input, init);
    }
    throw new Error(`Fetch not intercepted and no original fetch found for: ${urlStr}`);
  };
}

export function restoreSecurityMockFetch(): void {
  if (originalFetch !== null) {
    globalThis.fetch = originalFetch;
    originalFetch = null;
  }
}
