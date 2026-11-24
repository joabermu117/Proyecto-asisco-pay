// client-app/src/features/auth/services/authApi.js

const DEFAULT_API_BASE = import.meta.env.VITE_API_URL || '/api';
const FALLBACK_API_BASE = 'http://localhost:3000/api';

function sanitizeAuthError(rawMessage, fallbackMessage) {
  if (!rawMessage || typeof rawMessage !== 'string') return fallbackMessage;
  const trimmed = rawMessage.trim();
  const isTechnical =
    /failed to fetch|networkerror|load failed|http\s*\d{3}|database|prisma|postgres|ms-security|econnrefused|unexpected token|internal server/i.test(
      trimmed
    );
  return isTechnical ? fallbackMessage : trimmed;
}

/**
 * Realiza peticiones HTTP hacia los endpoints de autenticación y portal de donantes.
 * Inyecta el header Authorization Bearer si se proporciona un token.
 */
async function authApiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const fetchConfig = {
    ...options,
    headers,
  };

  // Remover token del objeto de opciones para fetch
  delete fetchConfig.token;

  let response;
  try {
    response = await fetch(`${DEFAULT_API_BASE}${path}`, fetchConfig);
    const contentType = response.headers.get('content-type') || '';

    // Si la ruta relativa devolvió el HTML de la SPA en modo dev, fallback a localhost:3000
    if (
      DEFAULT_API_BASE === '/api' &&
      response.ok &&
      contentType.includes('text/html')
    ) {
      response = await fetch(`${FALLBACK_API_BASE}${path}`, fetchConfig);
    }
  } catch {
    if (DEFAULT_API_BASE === '/api') {
      try {
        response = await fetch(`${FALLBACK_API_BASE}${path}`, fetchConfig);
      } catch {
        throw new Error(
          'No pudimos conectarnos en este momento. Verifica tu conexión a internet e intenta nuevamente.'
        );
      }
    } else {
      throw new Error(
        'No pudimos conectarnos en este momento. Verifica tu conexión a internet e intenta nuevamente.'
      );
    }
  }

  const json = await response.json().catch(() => null);

  if (!response.ok || (json && json.success === false)) {
    const details = json?.error?.details || json?.details;
    const detailMsg =
      Array.isArray(details) && details.length > 0
        ? details.map((d) => d.message || d).join('. ')
        : null;
    const rawMsg = detailMsg || json?.error?.message || json?.message || '';
    const message = sanitizeAuthError(
      rawMsg,
      'No pudimos completar tu solicitud en este momento. Por favor intenta nuevamente.'
    );
    const error = new Error(message);
    error.status = response.status;
    error.code = json?.error?.code || json?.code;
    error.details = details || [];
    throw error;
  }

  return json?.data !== undefined ? json.data : json;
}

/**
 * Consulta y pre-carga la información de un donante existente por documento o correo.
 * POST /api/auth/lookup-donor
 * @param {{ documento?: string, tipo_documento?: string, email?: string }} params
 */
export async function lookupDonor({ documento, tipo_documento, email }) {
  const payload = {};
  if (documento) payload.documento = String(documento).trim();
  if (tipo_documento) payload.tipo_documento = String(tipo_documento).toUpperCase().trim();
  if (email) payload.email = String(email).toLowerCase().trim();

  return authApiRequest('/auth/lookup-donor', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Registra un donante en ms-security y vincula usuario_id en cascada.
 * POST /api/auth/register-donor
 * @param {Object} data
 */
export async function registerDonor(data) {
  return authApiRequest('/auth/register-donor', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/**
 * Creación rápida de cuenta ("Ingreso rápido") usando únicamente los datos ya ingresados en la donación.
 * POST /api/auth/quick-register
 * @param {Object} data
 */
export async function quickRegisterDonor(data) {
  return authApiRequest('/auth/quick-register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/**
 * Inicia sesión con credenciales contra ms-security.
 * POST /api/auth/login
 * @param {{ email: string, password: string }} credentials
 */
export async function login({ email, password }) {
  return authApiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: String(email).trim().toLowerCase(),
      password,
    }),
  });
}

/**
 * Obtiene el perfil unificado del donante autenticado (donaciones, suscripciones, certificados, KPIs).
 * GET /api/auth/me
 * @param {string} token
 */
export async function getProfile(token) {
  if (!token) {
    throw new Error('Tu sesión no está activa. Inicia sesión para consultar tu perfil.');
  }
  return authApiRequest('/auth/me', {
    method: 'GET',
    token,
  });
}

/**
 * Cambia la contraseña del donante autenticado.
 * PATCH /api/auth/cambiar-contrasena
 * @param {{ contrasenaActual: string, nuevaContrasena: string }} passwords
 * @param {string} token
 */
export async function cambiarContrasena({ contrasenaActual, nuevaContrasena }, token) {
  if (!token) {
    throw new Error('Tu sesión no está activa. Inicia sesión para cambiar tu contraseña.');
  }
  return authApiRequest('/auth/cambiar-contrasena', {
    method: 'PATCH',
    token,
    body: JSON.stringify({
      contrasenaActual,
      nuevaContrasena,
    }),
  });
}

/**
 * Modifica una suscripción propia del donante autenticado (estado, cuota_mensual, dia_cobro).
 * PATCH /api/auth/me/sponsorships/:id
 * @param {string} id
 * @param {{ estado?: string, cuota_mensual?: number, monto?: number, dia_cobro?: number }} data
 * @param {string} token
 */
export async function updateMySponsorship(id, data, token) {
  if (!token) {
    throw new Error('Tu sesión no está activa. Inicia sesión para actualizar tu suscripción.');
  }
  return authApiRequest(`/auth/me/sponsorships/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(data),
  });
}

export default {
  lookupDonor,
  registerDonor,
  quickRegisterDonor,
  login,
  getProfile,
  cambiarContrasena,
  updateMySponsorship,
};
