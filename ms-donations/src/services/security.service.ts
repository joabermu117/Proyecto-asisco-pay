// src/services/security.service.ts
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
} from '../utils/errors.js';
import {
  getRoleCacheTtlMs,
  getAdminRoles,
  getRevisorFiscalRoles,
  normalizeRoleName,
} from '../config/roles.js';

export interface SecurityUser {
  id: string;
  nombre: string;
  email: string;
  rol: string;
  roles?: string[] | undefined;
  documento?: string | null | undefined;
  tipo_documento?: string | null | undefined;
  [key: string]: unknown;
}

export type SecurityUserProfile = SecurityUser;

export interface CachedProfileEntry {
  user: SecurityUser;
  cachedAt: number;
  expiresAt: number;
}

/**
 * Helper to split a full name into `nombres` and `apellidos` matching ms-security constraints:
 * - "Carlos Mario Mendoza" -> nombres: "Carlos Mario", apellidos: "Mendoza"
 * - "Acme" -> nombres: "Acme", apellidos: "ASISCO" (minLength 1 required by ms-security)
 */
export function splitFullName(fullName: string): { nombres: string; apellidos: string } {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { nombres: 'Donante', apellidos: 'ASISCO' };
  }
  if (parts.length === 1) {
    return { nombres: parts[0]!, apellidos: 'ASISCO' };
  }
  return {
    nombres: parts.slice(0, -1).join(' '),
    apellidos: parts[parts.length - 1]!,
  };
}

export interface RegisterUserPayload {
  nombre: string;
  email: string;
  password: string;
  rol?: string | undefined;
  documento?: string | undefined;
  numero_documento?: string | undefined;
  tipo_documento?: string | undefined;
  [key: string]: unknown;
}

export interface LoginUserPayload {
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  contrasenaActual: string;
  nuevaContrasena: string;
}

export interface SecurityAuthResponse {
  token: string;
  usuario: SecurityUser;
}

export interface ChangePasswordResponse {
  success: boolean;
  message: string;
}

export interface SecurityHttpHandler {
  fetch(url: string, init?: RequestInit): Promise<Response>;
}

export type FetchFunction = (
  input: string | URL | globalThis.Request,
  init?: RequestInit
) => Promise<Response>;

export interface SecurityServiceOptions {
  baseUrl?: string | undefined;
  httpHandler?: SecurityHttpHandler | undefined;
  fetchFn?: FetchFunction | undefined;
  timeoutMs?: number | undefined;
  cacheTtlMs?: number | undefined;
}

/**
 * HTTP Client for ms-security external Identity Provider.
 * Includes a configurable in-memory role/profile cache (default 5 minutes)
 * to avoid excessive database queries to ms-security on protected endpoints.
 */
export class SecurityService {
  private readonly baseUrl: string;
  private readonly httpHandler: SecurityHttpHandler;
  private readonly timeoutMs: number;
  private readonly customCacheTtlMs?: number | undefined;
  private readonly profileCache: Map<string, CachedProfileEntry> = new Map();

  constructor(
    baseUrlOrOptions?: string | SecurityServiceOptions,
    maybeHandler?: SecurityHttpHandler
  ) {
    const defaultUrl =
      process.env['MS_SECURITY_URL'] || 'https://proyecto-asiscoup-g1.onrender.com';

    const envTimeout = process.env['MS_SECURITY_TIMEOUT_MS']
      ? Number(process.env['MS_SECURITY_TIMEOUT_MS'])
      : undefined;
    const defaultTimeout =
      envTimeout !== undefined && !isNaN(envTimeout) && envTimeout > 0
        ? envTimeout
        : 60000; // 60 segundos por defecto (tolerante a cold starts de Render)

    if (typeof baseUrlOrOptions === 'object' && baseUrlOrOptions !== null) {
      const opts = baseUrlOrOptions;
      this.baseUrl = (opts.baseUrl ?? defaultUrl).trim().replace(/\/+$/, '');
      if (opts.httpHandler) {
        this.httpHandler = opts.httpHandler;
      } else if (opts.fetchFn) {
        this.httpHandler = { fetch: (url, init) => opts.fetchFn!(url, init) };
      } else {
        this.httpHandler = { fetch: globalThis.fetch.bind(globalThis) };
      }
      this.timeoutMs = opts.timeoutMs ?? defaultTimeout;
      this.customCacheTtlMs = opts.cacheTtlMs;
    } else {
      this.baseUrl = (baseUrlOrOptions ?? defaultUrl).trim().replace(/\/+$/, '');
      this.httpHandler = maybeHandler ?? { fetch: globalThis.fetch.bind(globalThis) };
      this.timeoutMs = defaultTimeout;
    }
  }

  /**
   * Devuelve el timeout configurado en milisegundos para las conexiones hacia ms-security.
   */
  public getTimeoutMs(): number {
    return this.timeoutMs;
  }

  /**
   * Resolves the effective cache TTL in milliseconds (defaults to ROLE_CACHE_TTL_MS or 5 minutes = 300,000 ms).
   */
  public getEffectiveCacheTtlMs(): number {
    if (this.customCacheTtlMs !== undefined) {
      return this.customCacheTtlMs;
    }
    return getRoleCacheTtlMs();
  }

  /**
   * Invalidates the cached profile/role for a specific token.
   */
  public invalidateTokenCache(token: string): void {
    const cleanToken = token.trim();
    if (cleanToken) {
      this.profileCache.delete(cleanToken);
    }
  }

  /**
   * Clears all cached user profiles and roles.
   */
  public clearProfileCache(): void {
    this.profileCache.clear();
  }

  /**
   * Returns current number of entries in the profile cache.
   */
  public getCacheSize(): number {
    return this.profileCache.size;
  }

  /**
   * Registers a user in ms-security with role DONANTE (or specified role).
   * POST /api/auth/registro
   */
  public async registerUser(payload: RegisterUserPayload): Promise<SecurityAuthResponse> {
    const { nombres, apellidos } = splitFullName(payload.nombre);
    const docNum = (
      payload.documento ||
      payload.numero_documento ||
      (payload as Record<string, unknown>)['numero_identificacion'] ||
      ''
    ).toString().trim();

    const requestBody = {
      nombres,
      apellidos,
      numero_identificacion: docNum,
      ...(payload.tipo_documento ? { tipo_documento: payload.tipo_documento.trim() } : {}),
      correo_usuario: payload.email.trim().toLowerCase(),
      contraseña_usuario: payload.password,
      rol: payload.rol?.trim() || 'DONANTE',
    };

    const { status, data } = await this.makeRequest<any>('/api/auth/registro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (status >= 200 && status < 300) {
      // If ms-security returns token directly (e.g. custom mock proxy), use it
      if (data && typeof data === 'object' && (data.token || data.data?.token)) {
        return this.parseAuthResponse(data);
      }

      // Live ms-security's /registro returns HTTP 201 without a JWT token.
      // Automatically chain an immediate call to loginUser to acquire the session JWT token and user profile.
      const secUser = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
      const loginRes = await this.loginUser({
        email: payload.email,
        password: payload.password,
      });

      const resolvedId = String(
        secUser['id_usuario'] ?? secUser['id'] ?? loginRes.usuario.id
      );
      const resolvedEmail = String(
        secUser['correo_usuario'] ?? secUser['email'] ?? loginRes.usuario.email
      );
      const secNombres = secUser['nombres'] ? String(secUser['nombres']).trim() : '';
      const secApellidos = secUser['apellidos'] ? String(secUser['apellidos']).trim() : '';
      const resolvedNombre = (secNombres || secApellidos)
        ? `${secNombres} ${secApellidos}`.trim()
        : String(secUser['nombre'] ?? loginRes.usuario.nombre ?? payload.nombre.trim());
      const resolvedRol = String(secUser['rol'] ?? loginRes.usuario.rol ?? 'DONANTE');
      const resolvedDoc = secUser['numero_identificacion']
        ? String(secUser['numero_identificacion'])
        : (secUser['documento'] ? String(secUser['documento']) : (loginRes.usuario.documento || docNum || undefined));
      const resolvedTipoDoc = secUser['tipo_documento']
        ? String(secUser['tipo_documento'])
        : (loginRes.usuario.tipo_documento || payload.tipo_documento || undefined);

      return {
        token: loginRes.token,
        usuario: {
          id: resolvedId,
          email: resolvedEmail,
          nombre: resolvedNombre,
          rol: resolvedRol,
          roles: loginRes.usuario.roles ?? [resolvedRol],
          ...(resolvedDoc ? { documento: resolvedDoc } : {}),
          ...(resolvedTipoDoc ? { tipo_documento: resolvedTipoDoc } : {}),
        },
      };
    }

    const message = this.extractErrorMessage(data);
    if (status === 409) {
      throw new ConflictError(
        message || 'El correo electrónico ya se encuentra registrado en el sistema de seguridad'
      );
    }
    if (status === 400) {
      throw new BadRequestError(message || 'Datos inválidos para registro en ms-security');
    }
    if (status === 403) {
      throw new ForbiddenError(message || 'Acceso denegado');
    }
    throw new AppError(
      message || `ms-security error (${status})`,
      status
    );
  }

  /**
   * Authenticates user credentials with ms-security.
   * POST /api/auth/login
   */
  public async loginUser(payload: LoginUserPayload): Promise<SecurityAuthResponse> {
    const requestBody = {
      correo_usuario: payload.email.trim().toLowerCase(),
      contraseña_usuario: payload.password,
    };

    const { status, data } = await this.makeRequest<any>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (status >= 200 && status < 300) {
      return this.parseAuthResponse(data);
    }

    const message = this.extractErrorMessage(data);
    if (status === 401) {
      throw new UnauthorizedError(message || 'Credenciales inválidas');
    }
    if (status === 400) {
      throw new BadRequestError(message || 'Correo y contraseña son requeridos');
    }
    throw new AppError(
      message || `ms-security login error (${status})`,
      status
    );
  }

  /**
   * Retrieves user profile and role from ms-security using Bearer token.
   * Caches the resolved profile & role in memory for ROLE_CACHE_TTL_MS (default 5 minutes)
   * so consecutive requests do not overload the ms-security database.
   * GET /api/auth/perfil
   */
  public async getUserProfile(
    token: string,
    options?: { bypassCache?: boolean | undefined }
  ): Promise<SecurityUser> {
    const cleanToken = token.trim();
    if (!cleanToken) {
      throw new UnauthorizedError('Token de autenticación requerido');
    }

    const ttlMs = this.getEffectiveCacheTtlMs();
    const now = Date.now();

    if (!options?.bypassCache && ttlMs > 0) {
      const cached = this.profileCache.get(cleanToken);
      if (cached) {
        if (now < cached.expiresAt) {
          return {
            ...cached.user,
            ...(cached.user.roles ? { roles: [...cached.user.roles] } : {}),
          };
        }
        this.profileCache.delete(cleanToken);
      }
    }

    const { status, data } = await this.makeRequest<any>('/api/auth/perfil', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
      },
    });

    if (status >= 200 && status < 300) {
      const profile = this.parseUserProfile(data);
      if (ttlMs > 0) {
        this.profileCache.set(cleanToken, {
          user: profile,
          cachedAt: now,
          expiresAt: now + ttlMs,
        });
      }
      return {
        ...profile,
        ...(profile.roles ? { roles: [...profile.roles] } : {}),
      };
    }

    // Remove invalid/expired token from cache if present
    this.profileCache.delete(cleanToken);

    const message = this.extractErrorMessage(data);
    if (status === 401) {
      throw new UnauthorizedError(message || 'Token de autenticación inválido o expirado');
    }
    if (status === 404) {
      throw new NotFoundError(message || 'Perfil de usuario no encontrado en ms-security');
    }
    throw new AppError(
      message || `ms-security profile error (${status})`,
      status
    );
  }

  /**
   * Alias for getUserProfile in Spanish
   */
  public async obtenerPerfil(
    token: string,
    options?: { bypassCache?: boolean | undefined }
  ): Promise<SecurityUser> {
    return this.getUserProfile(token, options);
  }

  /**
   * Proxies password update to ms-security using user's Bearer token.
   * PATCH /api/auth/cambiar-contrasena
   */
  public async changePassword(
    token: string,
    payload: ChangePasswordPayload
  ): Promise<ChangePasswordResponse> {
    const cleanToken = token.trim();
    if (!cleanToken) {
      throw new UnauthorizedError('Token de autenticación requerido');
    }

    const requestBody = {
      contraseña_actual: payload.contrasenaActual,
      nueva_contraseña: payload.nuevaContrasena,
    };

    const { status, data } = await this.makeRequest<any>('/api/auth/cambiar-contrasena', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (status >= 200 && status < 300) {
      return {
        success: true,
        message:
          data && typeof data === 'object' && typeof (data.mensaje || data.message) === 'string'
            ? (data.mensaje || data.message)
            : 'Contraseña actualizada exitosamente',
      };
    }

    const message = this.extractErrorMessage(data);
    if (status === 401) {
      throw new UnauthorizedError(
        message || 'La contraseña actual no es correcta o el token es inválido'
      );
    }
    if (status === 400) {
      throw new BadRequestError(
        message || 'La nueva contraseña no cumple con los requisitos de seguridad'
      );
    }
    throw new AppError(
      message || `ms-security change-password error (${status})`,
      status
    );
  }

  /**
   * Internal HTTP request execution helper.
   */
  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<{ status: number; data: T }> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = new Headers(options.headers || {});
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }

    let signal = options.signal;
    if (!signal) {
      try {
        signal = AbortSignal.timeout(this.timeoutMs);
      } catch {
        // Fallback if AbortSignal.timeout unavailable
      }
    }

    const fetchInit: RequestInit = {
      ...options,
      headers,
    };
    if (signal) {
      fetchInit.signal = signal;
    }

    let response: Response;
    try {
      response = await this.httpHandler.fetch(url, fetchInit);
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        (error.name === 'TimeoutError' ||
          error.name === 'AbortError' ||
          error.message.toLowerCase().includes('timeout') ||
          error.message.toLowerCase().includes('aborted'))
      ) {
        throw new AppError(
          'El servicio de ms-security no respondió a tiempo',
          504,
          'GATEWAY_TIMEOUT'
        );
      }
      const msg = error instanceof Error ? error.message : 'Error de conexión';
      throw new AppError(
        `No fue posible conectar con ms-security: ${msg}`,
        503,
        'SERVICE_UNAVAILABLE'
      );
    }

    let data: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch {
        data = null;
      }
    } else {
      try {
        const text = await response.text();
        data = text ? { message: text } : null;
      } catch {
        data = null;
      }
    }

    return { status: response.status, data };
  }

  private parseAuthResponse(data: any): SecurityAuthResponse {
    if (!data || typeof data !== 'object') {
      throw new AppError('Respuesta inesperada recibida de ms-security', 502);
    }
    const token = data.token ?? data.data?.token;
    if (!token || typeof token !== 'string') {
      throw new AppError('ms-security no devolvió un token de sesión válido', 502);
    }
    const rawUser = data.usuario ?? data.user ?? data.data?.usuario ?? data.data?.user;
    if (!rawUser || typeof rawUser !== 'object') {
      throw new AppError('ms-security no devolvió los datos del usuario autenticado', 502);
    }
    return {
      token,
      usuario: this.formatUserProfile(rawUser),
    };
  }

  private parseUserProfile(data: any): SecurityUser {
    if (!data || typeof data !== 'object') {
      throw new AppError('Respuesta inesperada recibida de ms-security', 502);
    }
    const rawUser =
      data.usuario ?? data.user ?? data.data?.usuario ?? data.data?.user ?? data;
    if (!rawUser || typeof rawUser !== 'object' || (!rawUser.id && rawUser.id_usuario === undefined)) {
      throw new AppError('ms-security no devolvió el perfil de usuario esperado', 502);
    }
    // If root data contains roles array while rawUser is nested, merge roles
    if (Array.isArray(data.roles) && !Array.isArray(rawUser.roles)) {
      return this.formatUserProfile({ ...rawUser, roles: data.roles });
    }
    return this.formatUserProfile(rawUser);
  }

  private formatUserProfile(raw: any): SecurityUser {
    const id = raw.id_usuario !== undefined ? String(raw.id_usuario) : String(raw.id ?? '');
    const nombres = raw.nombres
      ? `${raw.nombres} ${raw.apellidos ?? ''}`.trim()
      : String(raw.nombre ?? '');
    const email = String(raw.correo_usuario ?? raw.email ?? '');

    const extractedRoles: string[] = [];
    if (Array.isArray(raw.roles) && raw.roles.length > 0) {
      for (const item of raw.roles) {
        if (typeof item === 'object' && item !== null) {
          const rName = item.nombre_rol || item.rol || item.name;
          if (rName) extractedRoles.push(String(rName).trim());
        } else if (item) {
          extractedRoles.push(String(item).trim());
        }
      }
    }

    let rol = 'DONANTE';
    if (extractedRoles.length > 0 && extractedRoles[0]) {
      const adminRolesSet = new Set(getAdminRoles());
      const revisorRolesSet = new Set(getRevisorFiscalRoles());
      const matchedAdmin = extractedRoles.find((r) => adminRolesSet.has(normalizeRoleName(r)));
      const matchedRevisor = extractedRoles.find((r) => revisorRolesSet.has(normalizeRoleName(r)));
      rol = matchedAdmin ?? matchedRevisor ?? extractedRoles[0];
    } else if (raw.rol) {
      rol = String(raw.rol).trim();
      extractedRoles.push(rol);
    } else {
      extractedRoles.push('DONANTE');
    }

    const documento = raw.numero_identificacion
      ? String(raw.numero_identificacion)
      : (raw.documento ? String(raw.documento) : undefined);
    const tipo_documento = raw.tipo_documento ? String(raw.tipo_documento) : undefined;

    return {
      id,
      nombre: nombres,
      email,
      rol,
      roles: extractedRoles,
      ...(documento ? { documento } : {}),
      ...(tipo_documento ? { tipo_documento } : {}),
    };
  }

  private extractErrorMessage(data: any): string | null {
    if (!data || typeof data !== 'object') return null;
    if (typeof data.error === 'string') return data.error;
    if (typeof data.message === 'string') return data.message;
    if (typeof data.mensaje === 'string') return data.mensaje;
    if (data.error && typeof data.error === 'object') {
      if (typeof data.error.message === 'string') return data.error.message;
      if (typeof data.error.mensaje === 'string') return data.error.mensaje;
    }
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const first = data.errors[0];
      return typeof first === 'string' ? first : first?.message || first?.mensaje || null;
    }
    return null;
  }
}

export const securityService = new SecurityService();
