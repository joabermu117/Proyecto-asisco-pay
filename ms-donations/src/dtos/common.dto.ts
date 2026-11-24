// src/dtos/common.dto.ts
import { ValidationError, type ValidationErrorDetail } from '../utils/errors.js';
import type { PaginationMeta } from '../utils/pagination.js';

/**
 * Domain types matching database model enums and business definitions.
 */
export type PersonaType = 'NATURAL' | 'JURIDICA';
export type DocumentType = 'CC' | 'CE' | 'NIT' | 'PP' | 'PASAPORTE' | 'TI' | 'DNI';
export type DonationType = 'MONETARIA' | 'EN_ESPECIE' | 'RECURRENTE_PADRINO';
export type TransactionStatus = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'ENTREGADA' | 'ANULADA';
export type DeliveryStatus =
  | 'PENDIENTE_ENTREGA'
  | 'PENDIENTE_RECEPCION'
  | 'RECIBIDO'
  | 'VERIFICADO'
  | 'ENTREGADO_COMUNIDAD'
  | 'CANCELADO';
export type SponsorshipStatus = 'ACTIVA' | 'PAUSADA' | 'CANCELADA';
export type InitiativeStatus = 'BORRADOR' | 'ACTIVA' | 'FINALIZADA' | 'CANCELADA';
export type CertificateType = 'COMPROBANTE_PAGO' | 'COMPROBANTE_INMEDIATO' | 'CERTIFICADO_TRIBUTARIO';
export type CommunicationChannel = 'EMAIL' | 'SMS' | 'WHATSAPP';
export type MessageDeliveryStatus = 'PENDIENTE' | 'ENVIADO' | 'FALLIDO';

export type { PaginationMeta, ValidationErrorDetail };
export { ValidationError };

/**
 * Result object returned by pure validation functions.
 */
export interface ValidationResult<T> {
  isValid: boolean;
  errors?: string[] | undefined;
  details?: ValidationErrorDetail[] | undefined;
  value?: T | undefined;
}

/**
 * Standard success HTTP response envelope.
 */
export interface ApiResponse<T = unknown> {
  success: true;
  data: T;
  meta?: {
    timestamp: string;
    requestId?: string | undefined;
    pagination?: PaginationMeta | undefined;
  } | undefined;
}

/**
 * Standard error HTTP response envelope.
 */
export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ValidationErrorDetail[] | undefined;
  };
}

/**
 * Helper to construct a standardized API success envelope.
 */
export function createSuccessResponse<T>(
  data: T,
  meta?: {
    requestId?: string | undefined;
    pagination?: PaginationMeta | undefined;
  }
): ApiResponse<T> {
  return {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      ...(meta?.requestId ? { requestId: meta.requestId } : {}),
      ...(meta?.pagination ? { pagination: meta.pagination } : {}),
    },
  };
}

/**
 * Helper to construct a standardized API error envelope.
 */
export function createErrorResponse(
  code: string,
  message: string,
  details?: ValidationErrorDetail[] | undefined
): ApiErrorResponse {
  return {
    success: false,
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
    },
  };
}
