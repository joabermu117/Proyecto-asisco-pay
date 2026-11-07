// src/dtos/evidence.dto.ts
import type {
  ValidationErrorDetail,
  ValidationResult,
} from './common.dto.js';
import { ValidationError } from './common.dto.js';

export interface CreateEvidencePhotoInputDTO {
  url_foto?: string | undefined;
  file_base64?: string | undefined;
  file_name?: string | null | undefined;
  content_type?: string | null | undefined;
  caption?: string | null | undefined;
}

export interface CreateEvidencePhotoDTO extends CreateEvidencePhotoInputDTO {
  evidencia_id: string;
}

export interface CreateEvidenceDTO {
  reporte_impacto_id?: string | undefined;
  descripcion: string;
  fecha_registro?: string | Date | undefined;
  photos?: CreateEvidencePhotoInputDTO[] | undefined;
}

export interface UpdateEvidenceDTO {
  descripcion?: string | undefined;
  fecha_registro?: string | Date | undefined;
  reporte_impacto_id?: string | undefined;
  photos?: CreateEvidencePhotoInputDTO[] | undefined;
}

export interface EvidenceFilterDTO {
  reporte_impacto_id?: string | undefined;
  search?: string | undefined;
}

export function validateCreateEvidencePhotoInputDTO(
  input: unknown,
  fieldPrefix = ''
): ValidationResult<CreateEvidencePhotoInputDTO> {
  const details: ValidationErrorDetail[] = [];
  const prefix = fieldPrefix ? `${fieldPrefix}.` : '';

  if (!input || typeof input !== 'object') {
    details.push({
      field: fieldPrefix || 'body',
      message: 'Photo input must be a valid JSON object',
    });
    return {
      isValid: false,
      errors: details.map((d) => `${d.field}: ${d.message}`),
      details,
    };
  }

  const data = input as Record<string, unknown>;
  const urlFoto = typeof data['url_foto'] === 'string' ? data['url_foto'].trim() : '';
  const fileBase64 = typeof data['file_base64'] === 'string' ? data['file_base64'].trim() : '';

  if (!urlFoto && !fileBase64) {
    details.push({
      field: `${prefix}url_foto`,
      message:
        'Either url_foto (pre-uploaded URL or Data URI) or file_base64 (Base64/Data URI image) is required',
    });
  }

  let fileName: string | null = null;
  if (data['file_name'] !== undefined && data['file_name'] !== null) {
    if (typeof data['file_name'] === 'string') {
      fileName = data['file_name'].trim() || null;
    } else {
      details.push({ field: `${prefix}file_name`, message: 'file_name must be a string when provided' });
    }
  }

  let contentType: string | null = null;
  if (data['content_type'] !== undefined && data['content_type'] !== null) {
    if (typeof data['content_type'] === 'string') {
      contentType = data['content_type'].trim() || null;
    } else {
      details.push({
        field: `${prefix}content_type`,
        message: 'content_type must be a string when provided',
      });
    }
  }

  let caption: string | null = null;
  if (data['caption'] !== undefined && data['caption'] !== null) {
    if (typeof data['caption'] === 'string') {
      caption = data['caption'].trim() || null;
    } else {
      details.push({ field: `${prefix}caption`, message: 'caption must be a string when provided' });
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
      ...(urlFoto ? { url_foto: urlFoto } : {}),
      ...(fileBase64 ? { file_base64: fileBase64 } : {}),
      file_name: fileName,
      content_type: contentType,
      caption,
    },
  };
}

export function validateCreateEvidenceDTO(input: unknown): ValidationResult<CreateEvidenceDTO> {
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

  let reporteId: string | undefined = undefined;
  if (data['reporte_impacto_id'] !== undefined && data['reporte_impacto_id'] !== null) {
    if (typeof data['reporte_impacto_id'] === 'string') {
      const trimmedReporteId = data['reporte_impacto_id'].trim();
      if (trimmedReporteId) {
        reporteId = trimmedReporteId;
      }
    } else {
      details.push({
        field: 'reporte_impacto_id',
        message: 'reporte_impacto_id must be a string when provided',
      });
    }
  }

  const descripcion = typeof data['descripcion'] === 'string' ? data['descripcion'].trim() : '';
  if (descripcion.length < 3) {
    details.push({
      field: 'descripcion',
      message: 'descripcion is required and must have at least 3 characters',
    });
  }

  let fechaRegistro: string | undefined = undefined;
  if (data['fecha_registro'] !== undefined && data['fecha_registro'] !== null) {
    if (isNaN(Date.parse(String(data['fecha_registro'])))) {
      details.push({
        field: 'fecha_registro',
        message: 'fecha_registro must be a valid date string when provided',
      });
    } else {
      fechaRegistro = String(data['fecha_registro']);
    }
  }

  let photos: CreateEvidencePhotoInputDTO[] | undefined = undefined;
  if (data['photos'] !== undefined && data['photos'] !== null) {
    if (!Array.isArray(data['photos'])) {
      details.push({ field: 'photos', message: 'photos must be an array when provided' });
    } else {
      photos = [];
      data['photos'].forEach((item, index) => {
        const photoCheck = validateCreateEvidencePhotoInputDTO(item, `photos[${index}]`);
        if (!photoCheck.isValid || !photoCheck.value) {
          if (photoCheck.details) {
            details.push(...photoCheck.details);
          }
          return;
        }
        photos?.push(photoCheck.value);
      });
    }
  }

  // Also support top-level url_foto / file_base64 directly on the create evidence payload
  const topUrlFoto = typeof data['url_foto'] === 'string' ? data['url_foto'].trim() : '';
  const topFileBase64 = typeof data['file_base64'] === 'string' ? data['file_base64'].trim() : '';
  if (topUrlFoto || topFileBase64) {
    const topPhotoCheck = validateCreateEvidencePhotoInputDTO({
      url_foto: topUrlFoto || undefined,
      file_base64: topFileBase64 || undefined,
      file_name: data['file_name'],
      content_type: data['content_type'],
      caption: data['caption'] ?? null,
    });
    if (!topPhotoCheck.isValid || !topPhotoCheck.value) {
      if (topPhotoCheck.details) {
        details.push(...topPhotoCheck.details);
      }
    } else {
      if (!photos) {
        photos = [];
      }
      photos.push(topPhotoCheck.value);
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
      ...(reporteId ? { reporte_impacto_id: reporteId } : {}),
      descripcion,
      ...(fechaRegistro ? { fecha_registro: fechaRegistro } : {}),
      ...(photos && photos.length > 0 ? { photos } : {}),
    },
  };
}

export function assertValidCreateEvidenceDTO(input: unknown): CreateEvidenceDTO {
  const result = validateCreateEvidenceDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Evidence validation failed', result.details ?? []);
  }
  return result.value;
}

export function assertValidCreateEvidencePhotoInputDTO(input: unknown): CreateEvidencePhotoInputDTO {
  const result = validateCreateEvidencePhotoInputDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Evidence photo validation failed', result.details ?? []);
  }
  return result.value;
}
