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


/**
 * Crea o actualiza el perfil de un donante o voluntario en ms-donations (POST /api/donors).
 */
export async function upsertPublicDonor(donorPayload) {
  return apiRequest('/donors', {
    method: 'POST',
    body: JSON.stringify(donorPayload),
  });
}

/**
 * Registra un mensaje o postulación en la bitácora de comunicaciones (POST /api/messages).
 */
export async function createPublicContributorMessage(messagePayload) {
  return apiRequest('/messages', {
    method: 'POST',
    body: JSON.stringify(messagePayload),
  });
}

/**
 * Registra una donación de materiales / en especie (POST /api/donations con tipo EN_ESPECIE)
 * y registra la notificación logística asociada en /api/messages.
 */
export async function registerInKindDonation({
  donor,
  descripcion_especie,
  estado_entrega = 'PENDIENTE_RECEPCION',
  requiere_certificado = true,
  habeas_data = true,
  categoriaLabel = 'Materiales',
}) {
  const result = await createDonation({
    donor,
    tipo: 'EN_ESPECIE',
    descripcion_especie,
    estado_entrega,
    requiere_certificado: Boolean(requiere_certificado),
    habeas_data: Boolean(habeas_data),
  });

  const donorId = result?.donor?.id || result?.donation?.donante_id;
  const donationId = result?.donation?.id;
  const reference = result?.donation?.referencia || '';

  if (donorId) {
    try {
      await createPublicContributorMessage({
        donante_id: donorId,
        ...(donationId ? { donacion_id: donationId } : {}),
        tipo_canal: 'EMAIL',
        asunto: `[ESPECIE] Donación de ${categoriaLabel}${reference ? ` (${reference})` : ''}`,
        cuerpo: descripcion_especie,
        estado_envio: 'PENDIENTE',
      });
    } catch {
      // No bloquear la confirmación si el registro secundario en bitácora falla
    }
  }

  return result;
}

/**
 * Registra un ofrecimiento de servicios voluntarios en ms-donations:
 * 1. Crea/actualiza el perfil en POST /api/donors
 * 2. Registra la postulación estructurada en POST /api/messages
 */
export async function registerVolunteerService({
  donor,
  areaLabel,
  profesion,
  descripcion,
  disponibilidad,
  modalidadLabel,
}) {
  const savedDonor = await upsertPublicDonor(donor);
  const donorId = savedDonor?.id;

  const cuerpoDetalle = [
    `Área: ${areaLabel}`,
    `Profesión/Especialidad: ${profesion}`,
    `Disponibilidad: ${disponibilidad}`,
    `Modalidad: ${modalidadLabel}`,
    `Detalle: ${descripcion}`,
    `Contacto: ${donor.celular} · ${donor.correo} (${donor.ciudad})`,
  ].join(' | ');

  let savedMessage = null;
  if (donorId) {
    savedMessage = await createPublicContributorMessage({
      donante_id: donorId,
      tipo_canal: 'EMAIL',
      asunto: `[VOLUNTARIADO] ${areaLabel} — ${profesion}`,
      cuerpo: cuerpoDetalle,
      estado_envio: 'PENDIENTE',
    });
  }

  const reference = `VOL-${Date.now().toString(36).toUpperCase().slice(-6)}`;

  return {
    donor: savedDonor,
    message: savedMessage,
    reference,
  };
}
