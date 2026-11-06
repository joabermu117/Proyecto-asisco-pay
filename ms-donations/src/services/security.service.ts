// src/services/security.service.ts
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
} from '../utils/errors.js';

export interface SecurityUser {
  id: string;
  nombre: string;
  email: string;
  rol: string;
  documento?: string | null | undefined;
  tipo_documento?: string | null | undefined;
  [key: string]: unknown;
}

export type SecurityUserProfile = SecurityUser;

export interface RegisterUserPayload {
  nombre: string;
  email: string;
  password: string;
  rol?: string | undefined;
  documento?: string | undefined;
  tipo_documento?: string | undefined;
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
}

/**
 * HTTP Client for ms-security external Identity Provider.
 * Uses native fetch with pluggable transport for offline testability.
 */
export class SecurityService {
  private readonly baseUrl: string;
  private readonly httpHandler: SecurityHttpHandler;
  private readonly timeoutMs: number;

  constructor(
    baseUrlOrOptions?: string | SecurityServiceOptions,
    maybeHandler?: SecurityHttpHandler
  ) {
    const defaultUrl =
      process.env['MS_SECURITY_URL'] || 'https://proyecto-asiscoup-g1.onrender.com';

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
      this.timeoutMs = opts.timeoutMs ?? 15000;
    } else {
      this.baseUrl = (baseUrlOrOptions ?? defaultUrl).trim().replace(/\/+$/, '');
      this.httpHandler = maybeHandler ?? { fetch: globalThis.fetch.bind(globalThis) };
      this.timeoutMs = 15000;
    }
  }

  /**
   * Registers a user in ms-security with role DONANTE.
   * POST /api/auth/registro
   */
  public async registerUser(payload: RegisterUserPayload): Promise<SecurityAuthResponse> {
    const requestBody = {
      nombre: payload.nombre.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      rol: payload.rol?.trim() || 'DONANTE',
      ...(payload.documento ? { documento: payload.documento.trim() } : {}),
      ...(payload.tipo_documento ? { tipo_documento: payload.tipo_documento.trim() } : {}),
    };

    const { status, data } = await this.makeRequest<any>('/api/auth/registro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (status >= 200 && status < 300) {
      return this.parseAuthResponse(data);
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
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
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
   * Retrieves user profile from ms-security using Bearer token.
   * GET /api/auth/perfil
   */
  public async getUserProfile(token: string): Promise<SecurityUser> {
    const cleanToken = token.trim();
    if (!cleanToken) {
      throw new UnauthorizedError('Token de autenticación requerido');
    }

    const { status, data } = await this.makeRequest<any>('/api/auth/perfil', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
      },
    });

    if (status >= 200 && status < 300) {
      return this.parseUserProfile(data);
    }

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
      contrasenaActual: payload.contrasenaActual,
      nuevaContrasena: payload.nuevaContrasena,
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
          data && typeof data === 'object' && typeof data.message === 'string'
            ? data.message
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
      if (error instanceof Error && error.name === 'TimeoutError') {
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
    if (!rawUser || typeof rawUser !== 'object' || !rawUser.id) {
      throw new AppError('ms-security no devolvió el perfil de usuario esperado', 502);
    }
    return this.formatUserProfile(rawUser);
  }

  private formatUserProfile(raw: any): SecurityUser {
    return {
      id: String(raw.id),
      nombre: String(raw.nombre ?? ''),
      email: String(raw.email ?? ''),
      rol: String(raw.rol ?? 'DONANTE'),
      documento: raw.documento ? String(raw.documento) : undefined,
      tipo_documento: raw.tipo_documento ? String(raw.tipo_documento) : undefined,
    };
  }

  private extractErrorMessage(data: any): string | null {
    if (!data || typeof data !== 'object') return null;
    if (typeof data.message === 'string') return data.message;
    if (typeof data.error === 'string') return data.error;
    if (data.error && typeof data.error.message === 'string') return data.error.message;
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const first = data.errors[0];
      return typeof first === 'string' ? first : first?.message || null;
    }
    return null;
  }
}

export const securityService = new SecurityService();
