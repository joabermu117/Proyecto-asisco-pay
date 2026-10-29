// src/dtos/impact-report.dto.ts
import type {
  ValidationErrorDetail,
  ValidationResult,
} from './common.dto.js';
import { ValidationError } from './common.dto.js';

export interface CreateImpactReportDTO {
  iniciativa_id: string;
  titulo: string;
  resumen: string;
  fecha_publicacion?: string | Date | undefined;
}

export interface UpdateImpactReportDTO {
  titulo?: string | undefined;
  resumen?: string | undefined;
  fecha_publicacion?: string | Date | undefined;
}

export interface ImpactReportFilterDTO {
  iniciativa_id?: string | undefined;
}

export function validateCreateImpactReportDTO(input: unknown): ValidationResult<CreateImpactReportDTO> {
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

  const iniciativaId = typeof data['iniciativa_id'] === 'string' ? data['iniciativa_id'].trim() : '';
  if (!iniciativaId) {
    details.push({
      field: 'iniciativa_id',
      message: 'iniciativa_id is required and must be a non-empty string',
    });
  }

  const titulo = typeof data['titulo'] === 'string' ? data['titulo'].trim() : '';
  if (titulo.length < 3) {
    details.push({
      field: 'titulo',
      message: 'titulo is required and must have at least 3 characters',
    });
  }

  const resumen = typeof data['resumen'] === 'string' ? data['resumen'].trim() : '';
  if (resumen.length < 5) {
    details.push({
      field: 'resumen',
      message: 'resumen is required and must have at least 5 characters',
    });
  }

  let fechaPublicacion: string | undefined = undefined;
  if (data['fecha_publicacion'] !== undefined && data['fecha_publicacion'] !== null) {
    if (isNaN(Date.parse(String(data['fecha_publicacion'])))) {
      details.push({
        field: 'fecha_publicacion',
        message: 'fecha_publicacion must be a valid date string when provided',
      });
    } else {
      fechaPublicacion = String(data['fecha_publicacion']);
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
      iniciativa_id: iniciativaId,
      titulo,
      resumen,
      ...(fechaPublicacion ? { fecha_publicacion: fechaPublicacion } : {}),
    },
  };
}

export function assertValidCreateImpactReportDTO(input: unknown): CreateImpactReportDTO {
  const result = validateCreateImpactReportDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Impact report validation failed', result.details ?? []);
  }
  return result.value;
}
