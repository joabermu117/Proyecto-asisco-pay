const DEFAULT_API_BASE = import.meta.env?.VITE_API_URL || '/api';
const FALLBACK_API_BASE = 'http://localhost:3000/api';
const TOKEN_STORAGE_KEY = 'asisco_auth_token';

/**
 * Obtiene el token JWT activo almacenado en localStorage (si existe).
 */
function getStoredAuthToken() {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

/**
 * Normaliza el endpoint asegurando que no se duplique el prefijo /api
 * cuando DEFAULT_API_BASE o FALLBACK_API_BASE ya lo incluyen.
 */
function normalizeEndpoint(endpoint = '') {
  if (typeof endpoint !== 'string') return '';
  const trimmed = endpoint.trim();
  if (trimmed.startsWith('/api/')) {
    return trimmed.replace(/^\/api/, '');
  }
  if (trimmed === '/api') {
    return '';
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

/**
 * Ejecuta una petición HTTP contra el backend ms-donations retornando el payload JSON completo.
 * Adjunta automáticamente el header Authorization Bearer cuando el usuario tiene sesión activa.
 * Soporta cancelación vía AbortController (options.signal) sin reintentos erróneos en fallback.
 */
async function performRequest(endpoint, options = {}) {
  const normalizedPath = normalizeEndpoint(endpoint);
  const token = options.token || getStoredAuthToken();
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  const fetchConfig = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(options.headers || {}),
    },
  };

  let response;
  try {
    response = await fetch(`${DEFAULT_API_BASE}${normalizedPath}`, fetchConfig);
    const contentType = response.headers.get('content-type') || '';

    if (
      DEFAULT_API_BASE === '/api' &&
      response.ok &&
      contentType.includes('text/html')
    ) {
      response = await fetch(`${FALLBACK_API_BASE}${normalizedPath}`, fetchConfig);
    }
  } catch (networkErr) {
    // Si la petición fue abortada intencionalmente por AbortController, propagar inmediatamente
    if (options.signal?.aborted || networkErr?.name === 'AbortError') {
      throw networkErr;
    }

    if (DEFAULT_API_BASE === '/api') {
      response = await fetch(`${FALLBACK_API_BASE}${normalizedPath}`, fetchConfig);
    } else {
      throw networkErr;
    }
  }

  const json = await response.json().catch(() => null);

  if (!response.ok || (json && json.success === false)) {
    const details = json?.error?.details;
    const detailMsg =
      Array.isArray(details) && details.length > 0
        ? details.map((d) => d.message).join('. ')
        : null;
    const fallbackByStatus = {
      400: 'Revisa los datos ingresados e intenta nuevamente.',
      401: 'Tu sesión ha expirado. Por favor inicia sesión nuevamente.',
      403: 'No tienes permisos para realizar esta acción.',
      404: 'No encontramos el registro solicitado.',
      409: 'Ya existe un registro con estos mismos datos.',
      422: 'Algunos datos no son válidos. Verifica el formulario.',
    };
    const friendlyFallback =
      fallbackByStatus[response.status] ||
      (response.status >= 500
        ? 'No pudimos completar la operación en este momento. Intenta de nuevo en unos instantes.'
        : 'No pudimos completar tu solicitud. Intenta nuevamente.');
    const message =
      detailMsg ||
      json?.error?.message ||
      json?.message ||
      friendlyFallback;
    const error = new Error(message);
    error.status = response.status;
    error.details = details || [];
    throw error;
  }

  return json;
}

/**
 * Ejecuta una petición HTTP y devuelve únicamente el cuerpo `data` (comportamiento legado).
 */
export async function adminApiRequest(path, options = {}) {
  const json = await performRequest(path, options);
  return json?.data ?? json;
}

/**
 * Ejecuta una petición HTTP contra ms-donations y retorna `{ data, meta }`.
 * Cuando el backend responde `{ success: true, data: [...], meta: { pagination: ... } }`,
 * devuelve `{ data: res.data, meta: res.meta }`.
 */
export async function adminApiRequestWithMeta(endpoint, options = {}) {
  const json = await performRequest(endpoint, options);
  return {
    data: json?.data ?? json,
    meta: json?.meta || null,
  };
}

/**
 * Construye query strings a partir de un objeto de parámetros ignorando claves reservadas.
 */
function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  const ignoredKeys = new Set(['signal', 'token', 'headers']);

  Object.entries(params).forEach(([key, val]) => {
    if (ignoredKeys.has(key)) return;
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      searchParams.set(key, String(val).trim());
    }
  });

  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

// ==========================================
// DONANTES (/api/donors)
// ==========================================

export async function fetchDonors(filters = {}) {
  return adminApiRequest(`/donors${buildQueryString(filters)}`, {
    method: 'GET',
  });
}

export async function fetchDonorsPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/donors${buildQueryString(params)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchDonorsStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/donors/stats${buildQueryString(filters)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchDonorById(id) {
  return adminApiRequest(`/donors/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export async function createDonor(payload) {
  return adminApiRequest('/donors', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateDonor(id, payload) {
  return adminApiRequest(`/donors/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteDonor(id) {
  return adminApiRequest(`/donors/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ==========================================
// DONACIONES (/api/donations)
// ==========================================

export async function fetchDonations(filters = {}) {
  return adminApiRequest(`/donations${buildQueryString(filters)}`, {
    method: 'GET',
  });
}

export async function fetchDonationsPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/donations${buildQueryString(params)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchDonationsStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/donations/stats${buildQueryString(filters)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchDonationById(id) {
  return adminApiRequest(`/donations/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export async function createAdminDonation(payload) {
  return adminApiRequest('/donations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateDonation(id, payload) {
  return adminApiRequest(`/donations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateInKindDeliveryStatus(id, estado_entrega) {
  return adminApiRequest(`/donations/${encodeURIComponent(id)}/delivery-status`, {
    method: 'PATCH',
    body: JSON.stringify({ estado_entrega }),
  });
}

export async function simulateWompiStatus(reference, status, paymentMethodType = 'PSE') {
  return adminApiRequest(`/donations/ref/${encodeURIComponent(reference)}/simulate-wompi`, {
    method: 'POST',
    body: JSON.stringify({
      status,
      payment_method_type: paymentMethodType,
    }),
  });
}

export async function deleteDonation(id) {
  return adminApiRequest(`/donations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ==========================================
// PADRINOS / SUSCRIPCIONES (/api/sponsorships)
// ==========================================

export async function fetchSponsorships(filters = {}) {
  return adminApiRequest(`/sponsorships${buildQueryString(filters)}`, {
    method: 'GET',
  });
}

export async function fetchSponsorshipsPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/sponsorships${buildQueryString(params)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchSponsorshipsStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/sponsorships/stats${buildQueryString(filters)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchSponsorshipById(id) {
  return adminApiRequest(`/sponsorships/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export async function createSponsorship(payload) {
  return adminApiRequest('/sponsorships', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateSponsorshipStatus(id, estado) {
  return adminApiRequest(`/sponsorships/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  });
}

export async function updateSponsorship(id, payload) {
  return adminApiRequest(`/sponsorships/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// CERTIFICADOS Y CONFIGURACIÓN DE FIRMANTES (/api/certificates)
// ==========================================

export async function fetchSignersConfig() {
  return adminApiRequest('/certificates/signers-config', {
    method: 'GET',
  });
}

export async function saveSignersConfigApi(payload) {
  return adminApiRequest('/certificates/signers-config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchCertificates(filters = {}) {
  return adminApiRequest(`/certificates${buildQueryString(filters)}`, {
    method: 'GET',
  });
}

export async function fetchCertificatesPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/certificates${buildQueryString(params)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchCertificatesStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/certificates/stats${buildQueryString(filters)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function createCertificate(payload) {
  return adminApiRequest('/certificates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCertificate(id, payload) {
  return adminApiRequest(`/certificates/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function signCertificate(id, payload) {
  return adminApiRequest(`/certificates/${encodeURIComponent(id)}/sign`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteCertificate(id) {
  return adminApiRequest(`/certificates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ==========================================
// MENSAJES (/api/messages)
// ==========================================

export async function fetchMessages(filters = {}) {
  return adminApiRequest(`/messages${buildQueryString(filters)}`, {
    method: 'GET',
  });
}

export async function fetchMessagesPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/contributor-messages${buildQueryString(params)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchMessagesStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/contributor-messages/stats${buildQueryString(filters)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function createContributorMessage(payload) {
  return adminApiRequest('/messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateContributorMessage(id, payload) {
  return adminApiRequest(`/messages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateMessageDeliveryStatus(id, estado_envio, fecha_envio) {
  return adminApiRequest(`/messages/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({
      estado_envio,
      ...(fecha_envio ? { fecha_envio } : {}),
    }),
  });
}

export async function deleteContributorMessage(id) {
  return adminApiRequest(`/messages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ==========================================
// BANCO DE EVIDENCIAS (/api/evidences)
// ==========================================

export async function fetchEvidences(filters = {}) {
  return adminApiRequest(`/evidences${buildQueryString(filters)}`, {
    method: 'GET',
  });
}

export async function fetchEvidencesPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/evidences${buildQueryString(params)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchEvidencesStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/evidences/stats${buildQueryString(filters)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchEvidenceById(id) {
  return adminApiRequest(`/evidences/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export async function createEvidence(payload) {
  return adminApiRequest('/evidences', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateEvidence(id, payload) {
  return adminApiRequest(`/evidences/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteEvidence(id) {
  return adminApiRequest(`/evidences/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addEvidencePhoto(evidenceId, payload) {
  return adminApiRequest(`/evidences/${encodeURIComponent(evidenceId)}/photos`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteEvidencePhoto(photoId) {
  return adminApiRequest(`/evidences/photos/${encodeURIComponent(photoId)}`, {
    method: 'DELETE',
  });
}
export async function fetchSystemConfig() {
  return adminApiRequest('/config/system', {
    method: 'GET',
  });
}

export async function updateSystemConfigApi(payload) {
  return adminApiRequest('/config/system', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// INICIATIVAS DE RECAUDO (/api/initiatives)
// ==========================================

export async function fetchInitiatives(filters = {}) {
  return adminApiRequest(`/initiatives${buildQueryString(filters)}`, {
    method: 'GET',
  });
}

export async function fetchInitiativesPage(params = {}, options = {}) {
  const signal = options.signal || params.signal;
  return adminApiRequestWithMeta(`/initiatives${buildQueryString(params)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

export async function fetchInitiativesStats(filters = {}, options = {}) {
  const signal = options.signal || filters.signal;
  return adminApiRequestWithMeta(`/initiatives/stats${buildQueryString(filters)}`, {
    method: 'GET',
    ...options,
    ...(signal ? { signal } : {}),
  });
}

/**
 * Resumen público agregado en el backend (PostgreSQL) de las iniciativas ACTIVAS:
 * meta total, total recaudado y porcentaje de avance.
 */
export async function fetchInitiativesSummary() {
  return adminApiRequest('/initiatives/summary', {
    method: 'GET',
  });
}

export async function createInitiativeApi(payload) {
  return adminApiRequest('/initiatives', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateInitiativeApi(id, payload) {
  return adminApiRequest(`/initiatives/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteInitiativeApi(id) {
  return adminApiRequest(`/initiatives/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// Aliases de compatibilidad
export const fetchAdminDonations = fetchDonations;
export const fetchAdminDonors = fetchDonors;
export const fetchAdminSponsorships = fetchSponsorships;
export const fetchAdminCertificates = fetchCertificates;
export const fetchAdminMessages = fetchMessages;
export const fetchAdminEvidences = fetchEvidences;
export const fetchAdminInitiatives = fetchInitiatives;

