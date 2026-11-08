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
 * Ejecuta una petición HTTP contra el backend ms-donations.
 * Adjunta automáticamente el header Authorization Bearer cuando el usuario tiene sesión activa
 * para soportar la validación de roles (ROLE_ADMIN / ROLE_REVISOR_FISCAL) en ms-donations.
 */
async function adminApiRequest(path, options = {}) {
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
    response = await fetch(`${DEFAULT_API_BASE}${path}`, fetchConfig);
    const contentType = response.headers.get('content-type') || '';

    if (
      DEFAULT_API_BASE === '/api' &&
      response.ok &&
      contentType.includes('text/html')
    ) {
      response = await fetch(`${FALLBACK_API_BASE}${path}`, fetchConfig);
    }
  } catch (networkErr) {
    if (DEFAULT_API_BASE === '/api') {
      response = await fetch(`${FALLBACK_API_BASE}${path}`, fetchConfig);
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
    const message =
      detailMsg ||
      json?.error?.message ||
      json?.message ||
      `Error al procesar la solicitud (HTTP ${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.details = details || [];
    throw error;
  }

  return json?.data ?? json;
}

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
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
// CERTIFICADOS (/api/certificates)
// ==========================================

export async function fetchCertificates(filters = {}) {
  return adminApiRequest(`/certificates${buildQueryString(filters)}`, {
    method: 'GET',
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
