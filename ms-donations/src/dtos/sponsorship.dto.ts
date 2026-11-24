// src/dtos/sponsorship.dto.ts
import type {
  ValidationErrorDetail,
  ValidationResult,
  SponsorshipStatus,
} from './common.dto.js';
import { ValidationError } from './common.dto.js';
import type { CreateDonorDTO } from './donation.dto.js';
import { validateDonorDTO } from './donation.dto.js';

export type SponsorshipFrequency = 'MENSUAL' | 'ANUAL';

export interface CreateSponsorshipDTO {
  donor: CreateDonorDTO;
  cuota_mensual: number;
  dia_cobro: number;
  frecuencia?: SponsorshipFrequency | undefined;
  pago_automatico?: boolean | undefined;
  token_metodo_pago?: string | null | undefined;
  habeas_data: boolean;
}

export interface SponsorshipResult {
  sponsorship?: {
    id: string;
    donante_id: string;
    usuario_id?: string | null | undefined;
    cuota_mensual: number | string | unknown;
    dia_cobro: number;
    estado: SponsorshipStatus | string;
    token_metodo_pago?: string | null | undefined;
    fecha_inicio: Date | string;
    fecha_fin?: Date | string | null | undefined;
    frecuencia?: SponsorshipFrequency | undefined;
    pago_automatico?: boolean | undefined;
  } | undefined;
  donor?: {
    id: string;
    tipo_persona: string;
    tipo_documento: string;
    numero_documento: string;
    nombre_razon_social: string;
    correo: string;
    celular?: string | null | undefined;
    ciudad?: string | null | undefined;
  } | undefined;
  id?: string | undefined;
  donante_id?: string | undefined;
  cuota_mensual?: number | string | unknown | undefined;
  dia_cobro?: number | undefined;
  estado?: SponsorshipStatus | string | undefined;
  token_metodo_pago?: string | null | undefined;
  fecha_inicio?: Date | string | undefined;
  fecha_fin?: Date | string | null | undefined;
  frecuencia?: SponsorshipFrequency | undefined;
}

/**
 * Pure TypeScript validator for CreateSponsorshipDTO.
 */
export function validateCreateSponsorshipDTO(input: unknown): ValidationResult<CreateSponsorshipDTO> {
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

  // 1. Donor validation
  const donorResult = validateDonorDTO(data['donor']);
  if (!donorResult.isValid && donorResult.details) {
    details.push(...donorResult.details);
  }

  // 2. cuota_mensual
  const cuota = data['cuota_mensual'];
  if (typeof cuota !== 'number' || isNaN(cuota) || cuota <= 0) {
    details.push({
      field: 'cuota_mensual',
      message: 'cuota_mensual is required and must be greater than 0',
    });
  }

  // 3. dia_cobro
  const diaCobro = data['dia_cobro'];
  if (
    typeof diaCobro !== 'number' ||
    !Number.isInteger(diaCobro) ||
    diaCobro < 1 ||
    diaCobro > 31
  ) {
    details.push({
      field: 'dia_cobro',
      message: 'dia_cobro is required and must be an integer between 1 and 31',
    });
  }

  // 4. token_metodo_pago (optional)
  const token = data['token_metodo_pago'];
  let tokenSanitized: string | null = null;
  if (token !== undefined && token !== null) {
    if (typeof token === 'string' && token.trim().length > 0) {
      tokenSanitized = token.trim();
    } else {
      details.push({
        field: 'token_metodo_pago',
        message: 'token_metodo_pago must be a non-empty string when provided',
      });
    }
  }

  // 4b. frecuencia (optional: 'MENSUAL' | 'ANUAL')
  let frecuencia: SponsorshipFrequency | undefined = undefined;
  if (data['frecuencia'] !== undefined && data['frecuencia'] !== null) {
    const upperFreq =
      typeof data['frecuencia'] === 'string'
        ? data['frecuencia'].trim().toUpperCase()
        : '';
    if (upperFreq === 'MENSUAL' || upperFreq === 'ANUAL') {
      frecuencia = upperFreq as SponsorshipFrequency;
    } else {
      details.push({
        field: 'frecuencia',
        message: "frecuencia must be either 'MENSUAL' or 'ANUAL'",
      });
    }
  }

  // 4c. pago_automatico (optional boolean, defaults to false — reminder only)
  const pagoAutomatico =
    typeof data['pago_automatico'] === 'boolean' ? data['pago_automatico'] : undefined;

  // 5. habeas_data (Statutory compliance: Colombian Law 1581 of 2012)
  if (data['habeas_data'] === false) {
    details.push({
      field: 'habeas_data',
      message: 'Habeas Data authorization is mandatory under Colombian Law 1581 of 2012',
    });
  }

  if (details.length > 0 || !donorResult.value) {
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  const sanitized: CreateSponsorshipDTO = {
    donor: donorResult.value,
    cuota_mensual: cuota as number,
    dia_cobro: diaCobro as number,
    ...(frecuencia ? { frecuencia } : {}),
    ...(pagoAutomatico !== undefined ? { pago_automatico: pagoAutomatico } : {}),
    token_metodo_pago: tokenSanitized,
    habeas_data: true,
  };

  return {
    isValid: true,
    value: sanitized,
  };
}

/**
 * Asserts sponsorship DTO validity, throwing a standard ValidationError if invalid.
 */
export function assertValidCreateSponsorshipDTO(input: unknown): CreateSponsorshipDTO {
  const result = validateCreateSponsorshipDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Sponsorship validation failed', result.details ?? []);
  }
  return result.value;
}
