// src/dtos/certificate.dto.ts
import type {
  ValidationErrorDetail,
  ValidationResult,
} from './common.dto.js';
import { ValidationError } from './common.dto.js';
import { TipoCertificado } from '../generated/prisma/client.js';

export interface CreateCertificateDTO {
  donacion_id: string;
  donante_id: string;
  tipo_certificado: TipoCertificado;
  numero_consecutivo?: string | null | undefined;
  url_archivo?: string | null | undefined;
  firmado_por_contador?: boolean | undefined;
  nombre_contador?: string | null | undefined;
  tarjeta_profesional_contador?: string | null | undefined;
  fecha_emision?: string | Date | undefined;
  fecha_firma?: string | Date | null | undefined;
}

export interface UpdateCertificateDTO {
  tipo_certificado?: TipoCertificado | undefined;
  url_archivo?: string | null | undefined;
  firmado_por_contador?: boolean | undefined;
  nombre_contador?: string | null | undefined;
  tarjeta_profesional_contador?: string | null | undefined;
  fecha_firma?: string | Date | null | undefined;
}

export interface SignCertificateDTO {
  nombre_contador: string;
  tarjeta_profesional_contador: string;
  url_archivo?: string | null | undefined;
  fecha_firma?: string | Date | undefined;
}

export interface CertificateFilterDTO {
  donante_id?: string | undefined;
  donacion_id?: string | undefined;
  tipo_certificado?: TipoCertificado | undefined;
  firmado_por_contador?: boolean | undefined;
}

const VALID_CERTIFICATE_TYPES = Object.values(TipoCertificado);

/**
 * Pure TypeScript validator for CreateCertificateDTO.
 */
export function validateCreateCertificateDTO(input: unknown): ValidationResult<CreateCertificateDTO> {
  const details: ValidationErrorDetail[] = [];

  if (!input || typeof input !== 'object') {
    details.push({ field: 'body', message: 'Request body must be a valid JSON object' });
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  const data = input as Record<string, unknown>;

  const donacionId = typeof data['donacion_id'] === 'string' ? data['donacion_id'].trim() : '';
  if (!donacionId) {
    details.push({ field: 'donacion_id', message: 'donacion_id is required and must be a non-empty string' });
  }

  const donanteId = typeof data['donante_id'] === 'string' ? data['donante_id'].trim() : '';
  if (!donanteId) {
    details.push({ field: 'donante_id', message: 'donante_id is required and must be a non-empty string' });
  }

  const rawTipo = typeof data['tipo_certificado'] === 'string' ? data['tipo_certificado'].trim().toUpperCase() : '';
  if (!VALID_CERTIFICATE_TYPES.includes(rawTipo as TipoCertificado)) {
    details.push({
      field: 'tipo_certificado',
      message: `tipo_certificado must be one of: ${VALID_CERTIFICATE_TYPES.join(', ')}`,
    });
  }

  let numeroConsecutivo: string | null = null;
  if (data['numero_consecutivo'] !== undefined && data['numero_consecutivo'] !== null) {
    if (typeof data['numero_consecutivo'] === 'string' && data['numero_consecutivo'].trim().length > 0) {
      numeroConsecutivo = data['numero_consecutivo'].trim();
    } else {
      details.push({
        field: 'numero_consecutivo',
        message: 'numero_consecutivo must be a non-empty string when provided',
      });
    }
  }

  let urlArchivo: string | null = null;
  if (data['url_archivo'] !== undefined && data['url_archivo'] !== null) {
    if (typeof data['url_archivo'] === 'string' && data['url_archivo'].trim().length > 0) {
      urlArchivo = data['url_archivo'].trim();
    } else {
      details.push({
        field: 'url_archivo',
        message: 'url_archivo must be a non-empty string when provided',
      });
    }
  }

  const firmado = data['firmado_por_contador'] === true;

  let nombreContador: string | null = null;
  if (data['nombre_contador'] !== undefined && data['nombre_contador'] !== null) {
    if (typeof data['nombre_contador'] === 'string' && data['nombre_contador'].trim().length > 0) {
      nombreContador = data['nombre_contador'].trim();
    } else {
      details.push({
        field: 'nombre_contador',
        message: 'nombre_contador must be a non-empty string when provided',
      });
    }
  }

  let tarjetaContador: string | null = null;
  if (data['tarjeta_profesional_contador'] !== undefined && data['tarjeta_profesional_contador'] !== null) {
    if (
      typeof data['tarjeta_profesional_contador'] === 'string' &&
      data['tarjeta_profesional_contador'].trim().length > 0
    ) {
      tarjetaContador = data['tarjeta_profesional_contador'].trim();
    } else {
      details.push({
        field: 'tarjeta_profesional_contador',
        message: 'tarjeta_profesional_contador must be a non-empty string when provided',
      });
    }
  }

  if (firmado) {
    if (!nombreContador) {
      details.push({
        field: 'nombre_contador',
        message: 'nombre_contador is required when firmado_por_contador is true',
      });
    }
    if (!tarjetaContador) {
      details.push({
        field: 'tarjeta_profesional_contador',
        message: 'tarjeta_profesional_contador is required when firmado_por_contador is true',
      });
    }
  }

  let fechaEmision: string | undefined = undefined;
  if (data['fecha_emision'] !== undefined && data['fecha_emision'] !== null) {
    if (isNaN(Date.parse(String(data['fecha_emision'])))) {
      details.push({ field: 'fecha_emision', message: 'fecha_emision must be a valid ISO date string' });
    } else {
      fechaEmision = String(data['fecha_emision']);
    }
  }

  let fechaFirma: string | null = null;
  if (data['fecha_firma'] !== undefined && data['fecha_firma'] !== null) {
    if (isNaN(Date.parse(String(data['fecha_firma'])))) {
      details.push({ field: 'fecha_firma', message: 'fecha_firma must be a valid ISO date string' });
    } else {
      fechaFirma = String(data['fecha_firma']);
    }
  }

  if (details.length > 0) {
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  return {
    isValid: true,
    value: {
      donacion_id: donacionId,
      donante_id: donanteId,
      tipo_certificado: rawTipo as TipoCertificado,
      numero_consecutivo: numeroConsecutivo,
      url_archivo: urlArchivo,
      firmado_por_contador: firmado,
      nombre_contador: nombreContador,
      tarjeta_profesional_contador: tarjetaContador,
      ...(fechaEmision ? { fecha_emision: fechaEmision } : {}),
      fecha_firma: fechaFirma,
    },
  };
}

export function assertValidCreateCertificateDTO(input: unknown): CreateCertificateDTO {
  const result = validateCreateCertificateDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Certificate validation failed', result.details ?? []);
  }
  return result.value;
}

export function assertValidSignCertificateDTO(input: unknown): SignCertificateDTO {
  const details: ValidationErrorDetail[] = [];

  if (!input || typeof input !== 'object') {
    throw new ValidationError('Request body must be a valid JSON object');
  }

  const data = input as Record<string, unknown>;
  const nombre = typeof data['nombre_contador'] === 'string' ? data['nombre_contador'].trim() : '';
  const tarjeta =
    typeof data['tarjeta_profesional_contador'] === 'string'
      ? data['tarjeta_profesional_contador'].trim()
      : '';

  if (nombre.length < 3) {
    details.push({
      field: 'nombre_contador',
      message: 'nombre_contador is required and must have at least 3 characters',
    });
  }

  if (tarjeta.length < 2) {
    details.push({
      field: 'tarjeta_profesional_contador',
      message: 'tarjeta_profesional_contador is required and must be a valid professional card number',
    });
  }

  let urlArchivo: string | null | undefined = undefined;
  if (data['url_archivo'] !== undefined) {
    if (data['url_archivo'] === null) {
      urlArchivo = null;
    } else if (typeof data['url_archivo'] === 'string' && data['url_archivo'].trim().length > 0) {
      urlArchivo = data['url_archivo'].trim();
    } else {
      details.push({
        field: 'url_archivo',
        message: 'url_archivo must be a non-empty string or null when provided',
      });
    }
  }

  let fechaFirma: string | undefined = undefined;
  if (data['fecha_firma'] !== undefined && data['fecha_firma'] !== null) {
    if (isNaN(Date.parse(String(data['fecha_firma'])))) {
      details.push({ field: 'fecha_firma', message: 'fecha_firma must be a valid date string' });
    } else {
      fechaFirma = String(data['fecha_firma']);
    }
  }

  if (details.length > 0) {
    throw new ValidationError('Certificate signature validation failed', details);
  }

  return {
    nombre_contador: nombre,
    tarjeta_profesional_contador: tarjeta,
    ...(urlArchivo !== undefined ? { url_archivo: urlArchivo } : {}),
    ...(fechaFirma ? { fecha_firma: fechaFirma } : {}),
  };
}
