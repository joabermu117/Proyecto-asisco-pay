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
  cedula_contador?: string | null | undefined;
  tarjeta_profesional_contador?: string | null | undefined;
  firma_contador_imagen?: string | null | undefined;
  fecha_emision?: string | Date | undefined;
  fecha_firma?: string | Date | null | undefined;
}

export interface UpdateCertificateDTO {
  tipo_certificado?: TipoCertificado | undefined;
  url_archivo?: string | null | undefined;
  firmado_por_contador?: boolean | undefined;
  nombre_contador?: string | null | undefined;
  cedula_contador?: string | null | undefined;
  tarjeta_profesional_contador?: string | null | undefined;
  firma_contador_imagen?: string | null | undefined;
  fecha_firma?: string | Date | null | undefined;
}

export interface SignCertificateDTO {
  nombre_contador: string;
  cedula_contador?: string | null | undefined;
  tarjeta_profesional_contador: string;
  firma_contador_imagen?: string | null | undefined;
  url_archivo?: string | null | undefined;
  fecha_firma?: string | Date | undefined;
}

export interface SignersConfigDTO {
  nombre_revisor_fiscal: string;
  cargo_revisor_fiscal?: string | undefined;
  cedula_revisor_fiscal?: string | null | undefined;
  tarjeta_profesional_revisor_fiscal: string;
  firma_revisor_fiscal_imagen?: string | null | undefined;
  nombre_representante_legal: string;
  cargo_representante_legal?: string | undefined;
  cedula_representante_legal?: string | null | undefined;
  firma_representante_legal_imagen?: string | null | undefined;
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
 * Supports aliases (`consecutivo` -> `numero_consecutivo`, `tarjeta_profesional` -> `tarjeta_profesional_contador`).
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

  const rawTipo =
    typeof data['tipo_certificado'] === 'string' && data['tipo_certificado'].trim().length > 0
      ? data['tipo_certificado'].trim().toUpperCase()
      : TipoCertificado.CERTIFICADO_TRIBUTARIO;

  if (!VALID_CERTIFICATE_TYPES.includes(rawTipo as TipoCertificado)) {
    details.push({
      field: 'tipo_certificado',
      message: `tipo_certificado must be one of: ${VALID_CERTIFICATE_TYPES.join(', ')}`,
    });
  }

  const rawConsecutivo = data['numero_consecutivo'] ?? data['consecutivo'];
  let numeroConsecutivo: string | null = null;
  if (rawConsecutivo !== undefined && rawConsecutivo !== null) {
    if (typeof rawConsecutivo === 'string' && rawConsecutivo.trim().length > 0) {
      numeroConsecutivo = rawConsecutivo.trim();
    } else {
      details.push({
        field: 'numero_consecutivo',
        message: 'numero_consecutivo must be a non-empty string when provided',
      });
    }
  }

  const rawUrlArchivo = data['url_archivo'] ?? data['firma_imagen'];
  let urlArchivo: string | null = null;
  if (rawUrlArchivo !== undefined && rawUrlArchivo !== null) {
    if (typeof rawUrlArchivo === 'string' && rawUrlArchivo.trim().length > 0) {
      urlArchivo = rawUrlArchivo.trim();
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

  let cedulaContador: string | null = null;
  if (data['cedula_contador'] !== undefined && data['cedula_contador'] !== null) {
    if (typeof data['cedula_contador'] === 'string') {
      cedulaContador = data['cedula_contador'].trim() || null;
    }
  }

  const rawTarjeta =
    data['tarjeta_profesional_contador'] ?? data['tarjeta_profesional'];
  let tarjetaContador: string | null = null;
  if (rawTarjeta !== undefined && rawTarjeta !== null) {
    if (typeof rawTarjeta === 'string' && rawTarjeta.trim().length > 0) {
      tarjetaContador = rawTarjeta.trim();
    } else {
      details.push({
        field: 'tarjeta_profesional_contador',
        message: 'tarjeta_profesional_contador must be a non-empty string when provided',
      });
    }
  }

  const rawFirmaImagen = data['firma_contador_imagen'] ?? data['firma_imagen'];
  let firmaContadorImagen: string | null = null;
  if (rawFirmaImagen !== undefined && rawFirmaImagen !== null) {
    if (typeof rawFirmaImagen === 'string') {
      firmaContadorImagen = rawFirmaImagen.trim() || null;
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
      cedula_contador: cedulaContador,
      tarjeta_profesional_contador: tarjetaContador,
      firma_contador_imagen: firmaContadorImagen,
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
  const rawTarjeta =
    data['tarjeta_profesional_contador'] ?? data['tarjeta_profesional'];
  const tarjeta = typeof rawTarjeta === 'string' ? rawTarjeta.trim() : '';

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

  const cedula =
    typeof data['cedula_contador'] === 'string' && data['cedula_contador'].trim().length > 0
      ? data['cedula_contador'].trim()
      : undefined;

  const rawFirmaImagen = data['firma_contador_imagen'] ?? data['firma_revisor_fiscal_imagen'];
  let firmaContadorImagen: string | null | undefined = undefined;
  if (rawFirmaImagen !== undefined) {
    if (rawFirmaImagen === null || rawFirmaImagen === '') {
      firmaContadorImagen = null;
    } else if (typeof rawFirmaImagen === 'string') {
      firmaContadorImagen = rawFirmaImagen.trim();
    }
  }

  const rawUrlArchivo = data['url_archivo'] ?? data['firma_imagen'];
  let urlArchivo: string | null | undefined = undefined;
  if (rawUrlArchivo !== undefined) {
    if (rawUrlArchivo === null || rawUrlArchivo === '') {
      urlArchivo = null;
    } else if (typeof rawUrlArchivo === 'string' && rawUrlArchivo.trim().length > 0) {
      urlArchivo = rawUrlArchivo.trim();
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
    ...(cedula !== undefined ? { cedula_contador: cedula } : {}),
    tarjeta_profesional_contador: tarjeta,
    ...(firmaContadorImagen !== undefined ? { firma_contador_imagen: firmaContadorImagen } : {}),
    ...(urlArchivo !== undefined ? { url_archivo: urlArchivo } : {}),
    ...(fechaFirma ? { fecha_firma: fechaFirma } : {}),
  };
}

export function assertValidSignersConfigDTO(input: unknown): SignersConfigDTO {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Request body must be a valid JSON object');
  }

  const data = input as Record<string, unknown>;
  const rfObj = (data['revisorFiscal'] ?? data) as Record<string, unknown>;
  const rlObj = (data['representanteLegal'] ?? data) as Record<string, unknown>;

  const nombreRF = String(
    data['nombre_revisor_fiscal'] ?? rfObj['nombre'] ?? 'Luz Elena Giraldo Ríos'
  ).trim();
  const cargoRF = String(
    data['cargo_revisor_fiscal'] ?? rfObj['cargo'] ?? 'Revisor fiscal'
  ).trim();
  const cedulaRF = String(
    data['cedula_revisor_fiscal'] ??
      rfObj['cedula'] ??
      rfObj['cedulaPlaceholder'] ??
      ''
  ).trim();
  const tpRF = String(
    data['tarjeta_profesional_revisor_fiscal'] ??
      rfObj['tarjetaProfesional'] ??
      rfObj['tarjetaProfesionalPlaceholder'] ??
      'T.P. 142.890-T'
  ).trim();
  const firmaRF =
    typeof (data['firma_revisor_fiscal_imagen'] ?? rfObj['firmaImagen']) === 'string'
      ? String(data['firma_revisor_fiscal_imagen'] ?? rfObj['firmaImagen']).trim()
      : null;

  const nombreRL = String(
    data['nombre_representante_legal'] ??
      rlObj['nombre'] ??
      'Patricia Eugenia Gómez Salazar'
  ).trim();
  const cargoRL = String(
    data['cargo_representante_legal'] ?? rlObj['cargo'] ?? 'Representante legal'
  ).trim();
  const cedulaRL = String(
    data['cedula_representante_legal'] ??
      rlObj['cedula'] ??
      rlObj['cedulaPlaceholder'] ??
      ''
  ).trim();
  const firmaRL =
    typeof (data['firma_representante_legal_imagen'] ?? rlObj['firmaImagen']) === 'string'
      ? String(data['firma_representante_legal_imagen'] ?? rlObj['firmaImagen']).trim()
      : null;

  return {
    nombre_revisor_fiscal: nombreRF || 'Luz Elena Giraldo Ríos',
    cargo_revisor_fiscal: cargoRF || 'Revisor fiscal',
    cedula_revisor_fiscal: cedulaRF || null,
    tarjeta_profesional_revisor_fiscal: tpRF || 'T.P. 142.890-T',
    firma_revisor_fiscal_imagen: firmaRF || null,
    nombre_representante_legal: nombreRL || 'Patricia Eugenia Gómez Salazar',
    cargo_representante_legal: cargoRL || 'Representante legal',
    cedula_representante_legal: cedulaRL || null,
    firma_representante_legal_imagen: firmaRL || null,
  };
}
