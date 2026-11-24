const DEFAULT_API_BASE = import.meta.env.VITE_API_URL || '/api';
const FALLBACK_API_BASE = 'http://localhost:3000/api';

function sanitizeApiMessage(rawMessage, fallbackMessage) {
  if (!rawMessage || typeof rawMessage !== 'string') return fallbackMessage;
  const trimmed = rawMessage.trim();
  const isTechnical =
    /failed to fetch|networkerror|load failed|http\s*\d{3}|database|prisma|postgres|redis|bullmq|econnrefused|unexpected token|internal server/i.test(
      trimmed
    );
  return isTechnical ? fallbackMessage : trimmed;
}

/**
 * Ejecuta una petición HTTP contra el backend de donaciones.
 * Utiliza por defecto el proxy configurado en Vite (/api) o VITE_API_URL en producción.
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
    const details = json?.error?.details;
    const detailMsg =
      Array.isArray(details) && details.length > 0
        ? details.map((d) => d.message).join('. ')
        : null;
    const rawMsg = detailMsg || json?.error?.message || json?.message || '';
    const message = sanitizeApiMessage(
      rawMsg,
      'No pudimos completar tu solicitud en este momento. Por favor intenta nuevamente.'
    );
    const error = new Error(message);
    error.status = response.status;
    error.details = details || [];
    throw error;
  }

  return json?.data ?? json;
}

/**
 * Consulta las cifras públicas de impacto de la fundación (donaciones aprobadas y padrinos activos).
 */
export async function fetchPublicImpact() {
  return apiRequest('/donations/public-impact', {
    method: 'GET',
  });
}

/**
 * Registra una nueva donación (Monetaria, Plan Padrino o En Especie).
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
export async function getDonationByReference(
  reference,
  { sync = false, transactionId = '' } = {}
) {
  const params = new URLSearchParams();
  if (sync) params.set('sync', 'true');
  if (transactionId) params.set('transactionId', transactionId);
  const query = params.toString() ? `?${params.toString()}` : '';

  return apiRequest(`/donations/ref/${encodeURIComponent(reference)}${query}`, {
    method: 'GET',
  });
}

/**
 * Sincroniza y verifica directamente con el API de Wompi el estado real de una transacción
 * usando el ID devuelto por Wompi (?id=...) y/o la referencia interna.
 */
export async function syncWompiTransaction({ transactionId, reference }) {
  return apiRequest('/donations/wompi/sync', {
    method: 'POST',
    body: JSON.stringify({
      ...(transactionId ? { transactionId } : {}),
      ...(reference ? { reference } : {}),
    }),
  });
}

/**
 * Genera una sesión firmada (referencia + firma SHA-256) para Wompi Checkout
 * SIN crear ningún registro previo en la base de datos.
 */
export async function createWompiCheckoutSession({
  monto,
  tipo = 'MONETARIA',
  frecuencia,
  pago_automatico = false,
  requiere_certificado = true,
  redirectUrl,
}) {
  return apiRequest('/donations/checkout-session', {
    method: 'POST',
    body: JSON.stringify({
      monto: Number(monto),
      tipo,
      ...(frecuencia ? { frecuencia } : {}),
      ...(tipo === 'RECURRENTE_PADRINO' ? { pago_automatico: Boolean(pago_automatico) } : {}),
      requiere_certificado: Boolean(requiere_certificado),
      ...(redirectUrl ? { redirectUrl } : {}),
    }),
  });
}

/**
 * Verifica si una URL apunta a localhost o 127.0.0.1.
 * Importante: El firewall CloudFront WAF de Wompi bloquea con 403 Forbidden
 * cualquier petición GET a checkout.wompi.co que contenga la palabra "localhost"
 * o "127.0.0.1" dentro de `redirect-url`.
 */
function isLocalhostUrl(urlStr) {
  if (!urlStr) return true;
  try {
    const parsed = new URL(urlStr);
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1'
    );
  } catch {
    return /localhost|127\.0\.0\.1/i.test(urlStr);
  }
}

/**
 * Carga dinámicamente el script oficial de Wompi Widget (`https://checkout.wompi.co/widget.js`)
 * si aún no está disponible en `window.WidgetCheckout`.
 */
function ensureWompiWidgetScript() {
  if (typeof window !== 'undefined' && typeof window.WidgetCheckout === 'function') {
    return Promise.resolve(window.WidgetCheckout);
  }

  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector(
      'script[src="https://checkout.wompi.co/widget.js"]'
    );

    if (existingScript) {
      const checkReady = () => {
        if (typeof window.WidgetCheckout === 'function') {
          resolve(window.WidgetCheckout);
        }
      };
      existingScript.addEventListener('load', checkReady);
      existingScript.addEventListener('error', () =>
        reject(new Error('No se pudo cargar el widget de Wompi'))
      );
      setTimeout(checkReady, 500);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.wompi.co/widget.js';
    script.async = true;
    script.onload = () => resolve(window.WidgetCheckout);
    script.onerror = () => reject(new Error('No se pudo cargar el widget de Wompi'));
    document.head.appendChild(script);
  });
}

/**
 * Abre la pasarela de Wompi (usando el Widget oficial de Wompi `WidgetCheckout` para evitar
 * el bloqueo 403 de CloudFront WAF con `localhost` y capturar el `transaction.id` al finalizar).
 * Soporta donación única y Plan Padrino (Mensual o Anual).
 */
export async function redirectToWompiCheckout({
  amount,
  donationType = 'once',
  padrinoFrequency = 'monthly',
  frecuencia,
  autoPay = false,
  wantsCertificate = true,
  donor = null,
}) {
  const numericAmount = Number(amount || 100000);
  const isPadrino =
    donationType === 'padrino' ||
    donationType === 'monthly' ||
    donationType === 'RECURRENTE_PADRINO';

  const backendTipo = isPadrino ? 'RECURRENTE_PADRINO' : 'MONETARIA';
  const rawFreq = (frecuencia || padrinoFrequency || 'monthly').toString().toUpperCase();
  const backendFrecuencia = isPadrino
    ? rawFreq === 'ANNUAL' || rawFreq === 'ANUAL'
      ? 'ANUAL'
      : 'MENSUAL'
    : undefined;

  const typeLabel = isPadrino
    ? backendFrecuencia === 'ANUAL'
      ? 'Padrino anual'
      : 'Padrino mensual'
    : 'Donación única';

  const redirectUrl =
    import.meta.env.VITE_WOMPI_REDIRECT_URL ||
    `${window.location.origin}/donar/gracias`;

  const session = await createWompiCheckoutSession({
    monto: numericAmount,
    tipo: backendTipo,
    ...(backendFrecuencia ? { frecuencia: backendFrecuencia } : {}),
    pago_automatico: isPadrino ? Boolean(autoPay) : false,
    requiere_certificado: Boolean(wantsCertificate),
    redirectUrl,
  });

  const reference = session?.reference || session?.checkout?.reference || '';

  try {
    sessionStorage.setItem(
      'asisco_last_donation',
      JSON.stringify({
        reference,
        amount: numericAmount,
        donationType: typeLabel,
        padrinoFrequency: backendFrecuencia === 'ANUAL' ? 'annual' : 'monthly',
        ...(backendFrecuencia ? { frecuencia: backendFrecuencia } : {}),
        wantsCertificate: Boolean(wantsCertificate),
        issueDate: new Date().toISOString(),
        ...(donor
          ? {
              fullName: donor.nombre_razon_social,
              email: donor.correo,
              docType: donor.tipo_documento,
              docNumber: donor.numero_documento,
              phone: donor.celular,
              city: donor.ciudad,
            }
          : {}),
      })
    );
  } catch {
    // Ignorar si sessionStorage no está disponible
  }

  try {
    const WidgetCheckoutCtor = await ensureWompiWidgetScript();
    if (typeof WidgetCheckoutCtor === 'function') {
      const publicKey =
        session?.checkout?.publicKey ||
        import.meta.env.VITE_WOMPI_PUBLIC_KEY ||
        '';

      const widgetConfig = {
        currency: session?.checkout?.currency || 'COP',
        amountInCents: Number(session?.checkout?.amountInCents),
        reference,
        publicKey,
        signature: {
          integrity: session?.checkout?.signature,
        },
        collectCustomerLegalId: 'true',
        ...(!isLocalhostUrl(redirectUrl) ? { redirectUrl } : {}),
      };

      if (donor) {
        const cleanPhone = donor.celular
          ? String(donor.celular).replace(/^\+?57/, '').replace(/\D/g, '')
          : '';
        const legalIdType =
          donor.tipo_documento === 'PASAPORTE' ? 'PP' : donor.tipo_documento;

        widgetConfig.customerData = {
          ...(donor.correo ? { email: donor.correo } : {}),
          ...(donor.nombre_razon_social ? { fullName: donor.nombre_razon_social } : {}),
          ...(cleanPhone
            ? { phoneNumber: cleanPhone, phoneNumberPrefix: '+57' }
            : {}),
          ...(donor.numero_documento && legalIdType
            ? { legalId: donor.numero_documento, legalIdType }
            : {}),
        };
      }

      const checkoutWidget = new WidgetCheckoutCtor(widgetConfig);
      checkoutWidget.open((result) => {
        const tx = result?.transaction;
        const txId = tx?.id || '';
        const targetParams = new URLSearchParams();
        if (txId) targetParams.set('id', txId);
        if (reference) targetParams.set('ref', reference);
        window.location.href = `/donar/gracias${
          targetParams.toString() ? `?${targetParams.toString()}` : ''
        }`;
      });
      return session;
    }
  } catch {
    // Fallback a redirección completa si el script del widget fue bloqueado
  }

  const checkoutUrl = buildWompiCheckoutUrl(
    { ...session.checkout, redirectUrl },
    donor
  );
  window.location.href = checkoutUrl;
  return session;
}

/**
 * Construye la URL de redirección al Web Checkout de Wompi Colombia.
 * Omite `redirect-url` cuando apunta a `localhost` para evitar el error 403 de CloudFront WAF.
 */
export function buildWompiCheckoutUrl(checkout, donor) {
  const checkoutBaseUrl =
    import.meta.env.VITE_WOMPI_CHECKOUT_URL || 'https://checkout.wompi.co/p/';
  const publicKey =
    checkout?.publicKey || import.meta.env.VITE_WOMPI_PUBLIC_KEY || '';

  const params = new URLSearchParams({
    'public-key': publicKey,
    currency: checkout.currency || 'COP',
    'amount-in-cents': String(checkout.amountInCents),
    reference: checkout.reference,
    'signature:integrity': checkout.signature,
    'collect-customer-legal-id': 'true',
  });

  if (checkout.redirectUrl && !isLocalhostUrl(checkout.redirectUrl)) {
    params.set('redirect-url', checkout.redirectUrl);
  }
  if (donor?.correo) {
    params.set('customer-data:email', donor.correo);
  }
  if (donor?.nombre_razon_social) {
    params.set('customer-data:full-name', donor.nombre_razon_social);
  }
  if (donor?.celular) {
    const cleanPhone = String(donor.celular)
      .replace(/^\+?57/, '')
      .replace(/\D/g, '');
    if (cleanPhone) {
      params.set('customer-data:phone-number', cleanPhone);
      params.set('customer-data:phone-number-prefix', '+57');
    }
  }
  if (donor?.numero_documento) {
    params.set('customer-data:legal-id', donor.numero_documento);
  }
  if (donor?.tipo_documento) {
    const legalIdType =
      donor.tipo_documento === 'PASAPORTE' ? 'PP' : donor.tipo_documento;
    params.set('customer-data:legal-id-type', legalIdType);
  }

  const normalizedBase = checkoutBaseUrl.endsWith('/')
    ? checkoutBaseUrl
    : `${checkoutBaseUrl}/`;

  return `${normalizedBase}?${params.toString()}`;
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

/**
 * Guarda la preferencia de donación periódica (Cobro automático vs. Notificación de recordatorio)
 * registrando o actualizando la suscripción en ms-donations (POST /api/sponsorships).
 */
export async function saveDonationRecurringPreference({
  donor,
  amount,
  frequency = 'MENSUAL',
  preference = 'REMINDER', // 'AUTO' | 'REMINDER'
}) {
  const diaCobro = Math.min(Math.max(new Date().getDate(), 1), 28);
  const tokenMetodo = `FRECUENCIA:${frequency}|MODE:${preference}`;

  const payload = {
    donor: {
      tipo_persona: donor?.tipo_persona || 'NATURAL',
      tipo_documento: donor?.tipo_documento || 'CC',
      numero_documento: String(donor?.numero_documento || '00000000').trim(),
      nombre_razon_social: donor?.nombre_razon_social || 'Donante ASISCO',
      correo: donor?.correo || 'donante@asisco.org',
      celular: donor?.celular || undefined,
      ciudad: donor?.ciudad || 'Manizales',
    },
    cuota_mensual: Number(amount) || 50000,
    dia_cobro: diaCobro,
    frecuencia: frequency,
    pago_automatico: preference === 'AUTO',
    token_metodo_pago: tokenMetodo,
    habeas_data: true,
  };

  return apiRequest('/sponsorships', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
