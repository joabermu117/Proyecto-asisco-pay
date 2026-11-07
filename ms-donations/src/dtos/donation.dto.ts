// src/dtos/donation.dto.ts
import type {
  PersonaType,
  DocumentType,
  DonationType,
  DeliveryStatus,
  ValidationErrorDetail,
  ValidationResult,
} from './common.dto.js';
import { ValidationError } from './common.dto.js';

/**
 * Donor profile payload for creation or lookup upsert.
 */
export interface CreateDonorDTO {
  tipo_persona: PersonaType;
  tipo_documento: DocumentType;
  numero_documento: string;
  nombre_razon_social: string;
  correo: string;
  celular: string;
  ciudad: string;
  usuario_id?: string | null | undefined;
}

export type DonorDTO = CreateDonorDTO;

/**
 * Base common fields present across all donation requests.
 */
export interface BaseDonationDTO {
  donor: CreateDonorDTO;
  iniciativa_id?: string | null | undefined;
  usuario_id?: string | null | undefined;
  requiere_certificado: boolean;
  habeas_data: boolean;
  medio_pago?: string | null | undefined;
}

/**
 * Monetary one-time donation payload.
 */
export interface CreateMonetaryDonationDTO extends BaseDonationDTO {
  tipo: 'MONETARIA';
  monto: number;
  descripcion_especie?: null | undefined;
  estado_entrega?: null | undefined;
  dia_cobro?: null | undefined;
  token_metodo_pago?: null | undefined;
}

/**
 * In-kind goods/supplies contribution payload.
 */
export interface CreateInKindDonationDTO extends BaseDonationDTO {
  tipo: 'EN_ESPECIE';
  monto?: null | undefined;
  descripcion_especie: string;
  estado_entrega?: DeliveryStatus | null | undefined;
  dia_cobro?: null | undefined;
  token_metodo_pago?: null | undefined;
}

/**
 * Recurrent sponsorship donation payload initiated via donations endpoint.
 */
export interface CreateSponsorshipDonationDTO extends BaseDonationDTO {
  tipo: 'RECURRENTE_PADRINO';
  monto: number;
  cuota_mensual?: number | null | undefined;
  dia_cobro?: number | null | undefined;
  frecuencia?: 'MENSUAL' | 'ANUAL' | null | undefined;
  token_metodo_pago?: string | null | undefined;
  descripcion_especie?: null | undefined;
  estado_entrega?: null | undefined;
}

/**
 * Discriminated union representing any valid donation creation request.
 */
export type CreateDonationDTO =
  | CreateMonetaryDonationDTO
  | CreateInKindDonationDTO
  | CreateSponsorshipDonationDTO;

/**
 * Wompi Checkout integration payload returned to client for web checkout redirect/widget.
 */
export interface WompiCheckoutPayload {
  reference: string;
  amountInCents: number;
  currency: 'COP' | string;
  signature: string;
  publicKey: string;
  redirectUrl?: string | undefined;
  expirationTime?: string | undefined;
}

import type {
  Donation,
  Donor,
  Sponsorship,
  DonationCertificate,
} from '../generated/prisma/client.js';

/**
 * Structured result returned upon successful donation processing.
 */
export interface DonationCreationResult {
  donation: Donation;
  donor: Donor;
  isReturningDonor?: boolean | undefined;
  previousDonationsCount?: number | undefined;
  certificate?: DonationCertificate | null | undefined;
  taxCertificate?: DonationCertificate | null | undefined;
  certificates?: DonationCertificate[] | undefined;
  checkout?: WompiCheckoutPayload | undefined;
  checkoutPayload?: WompiCheckoutPayload | undefined;
  sponsorship?: Sponsorship | undefined;
  confirmation?: {
    message?: string | undefined;
    mensaje?: string | undefined;
    instructions?: string | undefined;
    instrucciones_entrega?: string | undefined;
  } | undefined;
}

// Validation Regex Patterns
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const DOC_REGEX = /^[A-Za-z0-9-]+$/;
const VALID_DOC_TYPES = new Set<string>(['CC', 'CE', 'NIT', 'PP', 'PASAPORTE', 'TI', 'DNI']);
const VALID_DONATION_TYPES = new Set<string>(['MONETARIA', 'EN_ESPECIE', 'RECURRENTE_PADRINO']);
const VALID_DELIVERY_STATUSES = new Set<string>([
  'PENDIENTE_ENTREGA',
  'PENDIENTE_RECEPCION',
  'RECIBIDO',
  'VERIFICADO',
  'ENTREGADO_COMUNIDAD',
  'CANCELADO',
]);

/**
 * Pure TypeScript validator for CreateDonorDTO.
 */
export function validateDonorDTO(
  input: unknown,
  fieldPrefix = 'donor.'
): ValidationResult<CreateDonorDTO> {
  const details: ValidationErrorDetail[] = [];

  if (!input || typeof input !== 'object') {
    details.push({ field: fieldPrefix.replace(/\.$/, ''), message: 'Donor object is required' });
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  const data = input as Record<string, unknown>;

  // tipo_persona
  if (data['tipo_persona'] !== 'NATURAL' && data['tipo_persona'] !== 'JURIDICA') {
    details.push({
      field: `${fieldPrefix}tipo_persona`,
      message: "tipo_persona must be either 'NATURAL' or 'JURIDICA'",
    });
  }

  // tipo_documento
  if (
    typeof data['tipo_documento'] !== 'string' ||
    !VALID_DOC_TYPES.has(data['tipo_documento'])
  ) {
    details.push({
      field: `${fieldPrefix}tipo_documento`,
      message: `tipo_documento must be one of: ${Array.from(VALID_DOC_TYPES).join(', ')}`,
    });
  }

  // numero_documento (sanitize dots and whitespace)
  const sanitizedDocNumber =
    typeof data['numero_documento'] === 'string'
      ? data['numero_documento'].trim().replace(/[\s.]/g, '')
      : '';

  if (
    sanitizedDocNumber.length < 4 ||
    sanitizedDocNumber.length > 20 ||
    !DOC_REGEX.test(sanitizedDocNumber)
  ) {
    details.push({
      field: `${fieldPrefix}numero_documento`,
      message: 'numero_documento must be 4-20 alphanumeric characters',
    });
  }

  // nombre_razon_social
  if (
    typeof data['nombre_razon_social'] !== 'string' ||
    data['nombre_razon_social'].trim().length < 2 ||
    data['nombre_razon_social'].trim().length > 150
  ) {
    details.push({
      field: `${fieldPrefix}nombre_razon_social`,
      message: 'nombre_razon_social must be between 2 and 150 characters',
    });
  }

  // correo
  if (
    typeof data['correo'] !== 'string' ||
    !EMAIL_REGEX.test(data['correo'].trim())
  ) {
    details.push({
      field: `${fieldPrefix}correo`,
      message: 'A valid email address is required',
    });
  }

  // celular (sanitize spaces, hyphens, parentheses)
  const sanitizedPhone =
    typeof data['celular'] === 'string'
      ? data['celular'].trim().replace(/[\s()-]/g, '')
      : '';

  if (!sanitizedPhone || !PHONE_REGEX.test(sanitizedPhone)) {
    details.push({
      field: `${fieldPrefix}celular`,
      message: 'Valid phone number is required (7 to 15 digits)',
    });
  }

  // ciudad
  if (
    typeof data['ciudad'] !== 'string' ||
    data['ciudad'].trim().length < 2 ||
    data['ciudad'].trim().length > 100
  ) {
    details.push({
      field: `${fieldPrefix}ciudad`,
      message: 'ciudad must be between 2 and 100 characters',
    });
  }

  // usuario_id (optional)
  let usuarioId: string | null = null;
  if (data['usuario_id'] !== undefined && data['usuario_id'] !== null) {
    if (typeof data['usuario_id'] === 'string' && data['usuario_id'].trim().length > 0) {
      usuarioId = data['usuario_id'].trim();
    } else {
      details.push({
        field: `${fieldPrefix}usuario_id`,
        message: 'usuario_id must be a non-empty string when provided',
      });
    }
  }

  if (details.length > 0) {
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  const sanitizedDonor: CreateDonorDTO = {
    tipo_persona: data['tipo_persona'] as PersonaType,
    tipo_documento: data['tipo_documento'] as DocumentType,
    numero_documento: sanitizedDocNumber,
    nombre_razon_social: (data['nombre_razon_social'] as string).trim(),
    correo: (data['correo'] as string).trim().toLowerCase(),
    celular: sanitizedPhone,
    ciudad: (data['ciudad'] as string).trim(),
    ...(usuarioId ? { usuario_id: usuarioId } : { usuario_id: null }),
  };

  return {
    isValid: true,
    value: sanitizedDonor,
  };
}

/**
 * Asserts donor DTO validity, throwing a standard ValidationError if invalid.
 */
export function assertValidDonorDTO(input: unknown, fieldPrefix = 'donor.'): CreateDonorDTO {
  const result = validateDonorDTO(input, fieldPrefix);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Donor validation failed', result.details ?? []);
  }
  return result.value;
}

/**
 * Pure TypeScript validator for CreateDonationDTO.
 */
export function validateCreateDonationDTO(input: unknown): ValidationResult<CreateDonationDTO> {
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

  // 1. Validate Donor
  const donorResult = validateDonorDTO(data['donor']);
  if (!donorResult.isValid && donorResult.details) {
    details.push(...donorResult.details);
  }

  // 2. Validate Donation Type
  const tipo = data['tipo'];
  if (typeof tipo !== 'string' || !VALID_DONATION_TYPES.has(tipo)) {
    details.push({
      field: 'tipo',
      message: `tipo must be one of: ${Array.from(VALID_DONATION_TYPES).join(', ')}`,
    });
  }

  // 3. Validate Habeas Data (Mandatory statutory compliance)
  if (data['habeas_data'] !== true) {
    details.push({
      field: 'habeas_data',
      message: 'Explicit Habeas Data authorization (Law 1581 of 2012) is mandatory and must be true',
    });
  }

  // 4. Validate requiere_certificado
  if (typeof data['requiere_certificado'] !== 'boolean') {
    details.push({
      field: 'requiere_certificado',
      message: 'requiere_certificado is required and must be a boolean (true/false)',
    });
  }

  // 5. Type-Specific Rules
  const monto = data['monto'];
  const descEspecie = data['descripcion_especie'];

  if (tipo === 'MONETARIA') {
    if (typeof monto !== 'number' || isNaN(monto) || monto <= 0) {
      details.push({
        field: 'monto',
        message: 'monto is required and must be a positive number greater than 0 for monetary donations',
      });
    }
  } else if (tipo === 'EN_ESPECIE') {
    // In-kind donations must NOT have a monetary amount
    if (monto !== undefined && monto !== null) {
      details.push({
        field: 'monto',
        message: 'In-kind donations must not specify a monetary amount',
      });
    }

    // In-kind description is mandatory and must have at least 5 non-whitespace characters
    if (
      typeof descEspecie !== 'string' ||
      descEspecie.trim().length < 5
    ) {
      details.push({
        field: 'descripcion_especie',
        message: 'descripcion_especie is required for in-kind donations and must contain at least 5 characters',
      });
    }

    // Optional delivery status check
    const entrega = data['estado_entrega'];
    if (entrega !== undefined && entrega !== null) {
      if (typeof entrega !== 'string' || !VALID_DELIVERY_STATUSES.has(entrega)) {
        details.push({
          field: 'estado_entrega',
          message: `estado_entrega must be one of: ${Array.from(VALID_DELIVERY_STATUSES).join(', ')}`,
        });
      }
    }
  } else if (tipo === 'RECURRENTE_PADRINO') {
    const rawMonto = monto ?? data['cuota_mensual'];
    if (typeof rawMonto !== 'number' || isNaN(rawMonto) || rawMonto <= 0) {
      details.push({
        field: 'monto',
        message: 'monto is required and must be greater than 0 for sponsorship donations',
      });
    }

    const diaCobro = data['dia_cobro'];
    if (diaCobro !== undefined && diaCobro !== null) {
      if (
        typeof diaCobro !== 'number' ||
        !Number.isInteger(diaCobro) ||
        diaCobro < 1 ||
        diaCobro > 31
      ) {
        details.push({
          field: 'dia_cobro',
          message: 'dia_cobro must be an integer between 1 and 31',
        });
      }
    }

    const rawFreq = data['frecuencia'];
    if (rawFreq !== undefined && rawFreq !== null) {
      const upperFreq = typeof rawFreq === 'string' ? rawFreq.trim().toUpperCase() : '';
      if (upperFreq !== 'MENSUAL' && upperFreq !== 'ANUAL') {
        details.push({
          field: 'frecuencia',
          message: "frecuencia must be either 'MENSUAL' or 'ANUAL'",
        });
      }
    }
  }

  // 6. iniciativa_id (optional)
  let iniciativaId: string | null = null;
  const iniciativaVal = data['iniciativa_id'];
  if (iniciativaVal !== undefined && iniciativaVal !== null) {
    if (typeof iniciativaVal === 'string' && iniciativaVal.trim().length > 0) {
      iniciativaId = iniciativaVal.trim();
    } else {
      details.push({
        field: 'iniciativa_id',
        message: 'iniciativa_id must be a non-empty string when provided',
      });
    }
  }

  // 7. top-level usuario_id (optional)
  let topUsuarioId: string | null = null;
  const usuarioIdVal = data['usuario_id'];
  if (usuarioIdVal !== undefined && usuarioIdVal !== null) {
    if (typeof usuarioIdVal === 'string' && usuarioIdVal.trim().length > 0) {
      topUsuarioId = usuarioIdVal.trim();
    }
  }

  // 8. medio_pago (optional)
  const medioPagoVal = data['medio_pago'];
  const medioPago =
    typeof medioPagoVal === 'string' && medioPagoVal.trim().length > 0
      ? medioPagoVal.trim()
      : null;

  if (details.length > 0 || !donorResult.value) {
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  // Construct typed and sanitized result object
  let validatedValue: CreateDonationDTO;

  if (tipo === 'MONETARIA') {
    validatedValue = {
      donor: donorResult.value,
      tipo: 'MONETARIA',
      monto: monto as number,
      iniciativa_id: iniciativaId,
      usuario_id: topUsuarioId,
      requiere_certificado: data['requiere_certificado'] as boolean,
      habeas_data: true,
      ...(medioPago ? { medio_pago: medioPago } : {}),
    };
  } else if (tipo === 'EN_ESPECIE') {
    const rawDelivery = data['estado_entrega'];
    const deliveryStatus: DeliveryStatus =
      typeof rawDelivery === 'string' && VALID_DELIVERY_STATUSES.has(rawDelivery)
        ? (rawDelivery as DeliveryStatus)
        : 'PENDIENTE_RECEPCION';

    validatedValue = {
      donor: donorResult.value,
      tipo: 'EN_ESPECIE',
      descripcion_especie: (descEspecie as string).trim(),
      estado_entrega: deliveryStatus,
      iniciativa_id: iniciativaId,
      usuario_id: topUsuarioId,
      requiere_certificado: data['requiere_certificado'] as boolean,
      habeas_data: true,
    };
  } else {
    const diaCobro = data['dia_cobro'];
    const token = data['token_metodo_pago'];
    const rawFreq = data['frecuencia'];
    const frecuencia =
      typeof rawFreq === 'string' && rawFreq.trim().toUpperCase() === 'ANUAL'
        ? ('ANUAL' as const)
        : typeof rawFreq === 'string' && rawFreq.trim().toUpperCase() === 'MENSUAL'
        ? ('MENSUAL' as const)
        : undefined;
    const finalMonto = (monto ?? data['cuota_mensual']) as number;
    validatedValue = {
      donor: donorResult.value,
      tipo: 'RECURRENTE_PADRINO',
      monto: finalMonto,
      cuota_mensual: finalMonto,
      dia_cobro: typeof diaCobro === 'number' ? diaCobro : 1,
      ...(frecuencia ? { frecuencia } : {}),
      token_metodo_pago: typeof token === 'string' && token.trim().length > 0 ? token.trim() : null,
      iniciativa_id: iniciativaId,
      usuario_id: topUsuarioId,
      requiere_certificado: data['requiere_certificado'] as boolean,
      habeas_data: true,
      ...(medioPago ? { medio_pago: medioPago } : {}),
    };
  }

  return {
    isValid: true,
    value: validatedValue,
  };
}

/**
 * Asserts donation DTO validity, throwing a standard ValidationError if invalid.
 */
export function assertValidCreateDonationDTO(input: unknown): CreateDonationDTO {
  const result = validateCreateDonationDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Donation request validation failed', result.details ?? []);
  }
  return result.value;
}
