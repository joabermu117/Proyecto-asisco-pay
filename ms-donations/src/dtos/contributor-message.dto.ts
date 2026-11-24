// src/dtos/contributor-message.dto.ts
import type {
  ValidationErrorDetail,
  ValidationResult,
} from './common.dto.js';
import { ValidationError } from './common.dto.js';
import { CanalComunicacion, EstadoEnvio } from '../generated/prisma/client.js';

export interface CreateContributorMessageDTO {
  donante_id: string;
  donacion_id?: string | null | undefined;
  tipo_canal: CanalComunicacion;
  asunto: string;
  cuerpo: string;
  estado_envio?: EstadoEnvio | undefined;
  fecha_envio?: string | Date | null | undefined;
}

export interface UpdateContributorMessageDTO {
  tipo_canal?: CanalComunicacion | undefined;
  asunto?: string | undefined;
  cuerpo?: string | undefined;
  estado_envio?: EstadoEnvio | undefined;
  fecha_envio?: string | Date | null | undefined;
}

export interface UpdateMessageStatusDTO {
  estado_envio: EstadoEnvio;
  fecha_envio?: string | Date | null | undefined;
}

export interface ContributorMessageFilterDTO {
  donante_id?: string | undefined;
  donacion_id?: string | undefined;
  tipo_canal?: CanalComunicacion | undefined;
  estado_envio?: EstadoEnvio | undefined;
  asunto_contains?: string | undefined;
  search?: string | undefined;
}

const VALID_CHANNELS = Object.values(CanalComunicacion);
const VALID_DELIVERY_STATUSES = Object.values(EstadoEnvio);

/**
 * Pure TypeScript validator for CreateContributorMessageDTO.
 */
export function validateCreateContributorMessageDTO(
  input: unknown
): ValidationResult<CreateContributorMessageDTO> {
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

  const donanteId = typeof data['donante_id'] === 'string' ? data['donante_id'].trim() : '';
  if (!donanteId) {
    details.push({ field: 'donante_id', message: 'donante_id is required and must be a non-empty string' });
  }

  let donacionId: string | null = null;
  if (data['donacion_id'] !== undefined && data['donacion_id'] !== null) {
    if (typeof data['donacion_id'] === 'string' && data['donacion_id'].trim().length > 0) {
      donacionId = data['donacion_id'].trim();
    } else {
      details.push({
        field: 'donacion_id',
        message: 'donacion_id must be a non-empty string when provided',
      });
    }
  }

  const rawCanal = typeof data['tipo_canal'] === 'string' ? data['tipo_canal'].trim().toUpperCase() : '';
  if (!VALID_CHANNELS.includes(rawCanal as CanalComunicacion)) {
    details.push({
      field: 'tipo_canal',
      message: `tipo_canal must be one of: ${VALID_CHANNELS.join(', ')}`,
    });
  }

  const asunto = typeof data['asunto'] === 'string' ? data['asunto'].trim() : '';
  if (asunto.length < 2) {
    details.push({
      field: 'asunto',
      message: 'asunto is required and must have at least 2 characters',
    });
  }

  const cuerpo = typeof data['cuerpo'] === 'string' ? data['cuerpo'].trim() : '';
  if (cuerpo.length < 2) {
    details.push({
      field: 'cuerpo',
      message: 'cuerpo is required and must have at least 2 characters',
    });
  }

  let estadoEnvio: EstadoEnvio = EstadoEnvio.PENDIENTE;
  if (data['estado_envio'] !== undefined && data['estado_envio'] !== null) {
    const rawEstado = typeof data['estado_envio'] === 'string' ? data['estado_envio'].trim().toUpperCase() : '';
    if (!VALID_DELIVERY_STATUSES.includes(rawEstado as EstadoEnvio)) {
      details.push({
        field: 'estado_envio',
        message: `estado_envio must be one of: ${VALID_DELIVERY_STATUSES.join(', ')}`,
      });
    } else {
      estadoEnvio = rawEstado as EstadoEnvio;
    }
  }

  let fechaEnvio: string | null = null;
  if (data['fecha_envio'] !== undefined && data['fecha_envio'] !== null) {
    if (isNaN(Date.parse(String(data['fecha_envio'])))) {
      details.push({ field: 'fecha_envio', message: 'fecha_envio must be a valid ISO date string' });
    } else {
      fechaEnvio = String(data['fecha_envio']);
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
      donante_id: donanteId,
      donacion_id: donacionId,
      tipo_canal: rawCanal as CanalComunicacion,
      asunto,
      cuerpo,
      estado_envio: estadoEnvio,
      fecha_envio: fechaEnvio,
    },
  };
}

export function assertValidCreateContributorMessageDTO(input: unknown): CreateContributorMessageDTO {
  const result = validateCreateContributorMessageDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Contributor message validation failed', result.details ?? []);
  }
  return result.value;
}

export function assertValidUpdateMessageStatusDTO(input: unknown): UpdateMessageStatusDTO {
  const details: ValidationErrorDetail[] = [];

  if (!input || typeof input !== 'object') {
    throw new ValidationError('Request body must be a valid JSON object');
  }

  const data = input as Record<string, unknown>;
  const rawEstado = typeof data['estado_envio'] === 'string' ? data['estado_envio'].trim().toUpperCase() : '';

  if (!VALID_DELIVERY_STATUSES.includes(rawEstado as EstadoEnvio)) {
    details.push({
      field: 'estado_envio',
      message: `estado_envio is required and must be one of: ${VALID_DELIVERY_STATUSES.join(', ')}`,
    });
  }

  let fechaEnvio: string | null | undefined = undefined;
  if (data['fecha_envio'] !== undefined) {
    if (data['fecha_envio'] === null) {
      fechaEnvio = null;
    } else if (!isNaN(Date.parse(String(data['fecha_envio'])))) {
      fechaEnvio = String(data['fecha_envio']);
    } else {
      details.push({ field: 'fecha_envio', message: 'fecha_envio must be a valid date string or null' });
    }
  }

  if (details.length > 0) {
    throw new ValidationError('Message status validation failed', details);
  }

  return {
    estado_envio: rawEstado as EstadoEnvio,
    ...(fechaEnvio !== undefined ? { fecha_envio: fechaEnvio } : {}),
  };
}
