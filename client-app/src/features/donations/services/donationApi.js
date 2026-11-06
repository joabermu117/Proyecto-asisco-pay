const DEFAULT_API_BASE = import.meta.env.VITE_API_URL || '/api';
const FALLBACK_API_BASE = 'http://localhost:3000/api';

/**
 * Ejecuta una petición HTTP contra el backend de donaciones.
 * Utiliza por defecto el proxy configurado en Vite (/api) o VITE_API_URL en producción.
 * Solo recurre al fallback directo (localhost:3000) si el servidor estático responde
 * con el HTML de la SPA (200 OK text/html, p. ej. en vite preview sin proxy) o si falla la red local,
 * evitando duplicar peticiones cuando el backend devuelve errores HTTP legítimos (4xx/5xx).
 */
async function apiRequest(path, options = {}) {
  const fetchConfig = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  };

  let response;
  try {
    response = await fetch(`${DEFAULT_API_BASE}${path}`, fetchConfig);
    const contentType = response.headers.get('content-type') || '';

    // Solo hacer fallback si la ruta relativa devolvió el index.html de la SPA (200 OK pero text/html)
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

/**
 * Registra una nueva donación (Monetaria, Plan Padrino o En Especie).
 * La donación inicia siempre en estado PENDIENTE y retorna el payload firmado (SHA-256) para Wompi Checkout.
 */
export async function createDonation(payload) {
  return apiRequest('/donations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Consulta los detalles de una donación junto con su donante y certificados por referencia.
 */
export async function getDonationByReference(reference) {
  return apiRequest(`/donations/ref/${encodeURIComponent(reference)}`, {
    method: 'GET',
  });
}

/**
 * PROVISIONAL (Pre-credenciales Wompi):
 * Simula la respuesta de la pasarela Wompi cambiando el estado entre PENDING, APPROVED y DECLINED.
 * Al pasar a APPROVED ejecuta el flujo real de webhook y genera COMPROBANTE_PAGO + CERTIFICADO_TRIBUTARIO.
 */
export async function simulateWompiGatewayStatus(reference, status, paymentMethodType = 'PSE') {
  return apiRequest(`/donations/ref/${encodeURIComponent(reference)}/simulate-wompi`, {
    method: 'POST',
    body: JSON.stringify({
      status,
      payment_method_type: paymentMethodType,
    }),
  });
}

/**
 * Construye la URL oficial de redirección al Web Checkout de Wompi Colombia
 * lista para usarse apenas se configuren las credenciales reales del comercio.
 */
export function buildWompiCheckoutUrl(checkout, donor) {
  const params = new URLSearchParams({
    'public-key': checkout.publicKey,
    currency: checkout.currency || 'COP',
    'amount-in-cents': String(checkout.amountInCents),
    reference: checkout.reference,
    'signature:integrity': checkout.signature,
  });

  if (checkout.redirectUrl) {
    params.set('redirect-url', checkout.redirectUrl);
  }
  if (donor?.correo) {
    params.set('customer-data:email', donor.correo);
  }
  if (donor?.nombre_razon_social) {
    params.set('customer-data:full-name', donor.nombre_razon_social);
  }
  if (donor?.celular) {
    params.set('customer-data:phone-number', donor.celular);
  }
  if (donor?.numero_documento) {
    params.set('customer-data:legal-id', donor.numero_documento);
  }
  if (donor?.tipo_documento) {
    params.set('customer-data:legal-id-type', donor.tipo_documento);
  }

  return `https://checkout.wompi.co/p/?${params.toString()}`;
}
