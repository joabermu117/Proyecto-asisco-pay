// src/dtos/auth.dto.ts
import type {
  PersonaType,
  DocumentType,
  ValidationErrorDetail,
  ValidationResult,
} from './common.dto.js';
import { ValidationError, BadRequestError } from '../utils/errors.js';
import type {
  Donor,
  Donation,
  Sponsorship,
  DonationCertificate,
  FundraisingInitiative,
} from '../generated/prisma/client.js';

// Regex Patterns
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
export const DOC_NUMBER_REGEX = /^[A-Za-z0-9-]+$/;
export const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
export const VALID_DOC_TYPES = new Set<string>([
  'CC',
  'CE',
  'NIT',
  'PP',
  'PASAPORTE',
  'TI',
  'DNI',
]);
export const VALID_PERSONA_TYPES = new Set<string>(['NATURAL', 'JURIDICA']);

// 1. Lookup Donor DTO
export interface LookupDonorDto {
  tipo_documento?: DocumentType | undefined;
  documento?: string | undefined;
  email?: string | undefined;
}

export interface LookupDonorResult {
  id: string;
  tipo_persona: PersonaType;
  tipo_documento: DocumentType;
  numero_documento: string;
  nombre_razon_social: string;
  correo: string;
  celular?: string | null | undefined;
  ciudad?: string | null | undefined;
  hasSecurityAccount: boolean;
  isReturningDonor: boolean;
  previousDonationsCount: number;
  hasActiveSponsorship: boolean;
}

// 2. Register Donor DTO
export interface RegisterDonorDto {
  nombre: string;
  email: string;
  password: string;
  tipo_documento: DocumentType;
  numero_documento: string;
  tipo_persona?: PersonaType | undefined;
  celular?: string | null | undefined;
  ciudad?: string | null | undefined;
}

// 2b. Quick Register Donor DTO (fast account creation using donation data + user's password only)
export interface QuickRegisterDonorDto {
  nombre: string;
  email: string;
  password: string;
  tipo_documento: DocumentType;
  numero_documento: string;
  tipo_persona?: PersonaType | undefined;
  celular?: string | null | undefined;
  ciudad?: string | null | undefined;
}

// 3. Login DTO
export interface LoginDto {
  email: string;
  password: string;
}

// 4. Change Password DTO
export interface ChangePasswordDto {
  contrasenaActual: string;
  nuevaContrasena: string;
}

// 5. Update Sponsorship DTO
export interface UpdateMySponsorshipDto {
  estado?: 'ACTIVA' | 'PAUSADA' | 'CANCELADA' | undefined;
  monto?: number | undefined;
  cuota_mensual?: number | undefined;
  dia_cobro?: number | undefined;
  frecuencia?: 'MENSUAL' | 'ANUAL' | undefined;
  pago_automatico?: boolean | undefined;
  token_metodo_pago?: string | null | undefined;
}

// 6. Response Payloads
export interface AuthUserPayload {
  id: string;
  nombre: string;
  email: string;
  rol: string;
  roles?: string[] | undefined;
}

export interface AuthSuccessPayload {
  token: string;
  user: AuthUserPayload;
  donor: Donor | null;
}

export interface DonorDashboardMetrics {
  totalDonado: number;
  cantidadDonaciones: number;
  donacionesAprobadas: number;
  esPadrinoActivo: boolean;
  ultimaDonacionFecha: Date | string | null;
}

export interface DonorProfilePayload {
  user: AuthUserPayload;
  donor: Donor | null;
  metrics: DonorDashboardMetrics;
  donations: (Donation & {
    iniciativa?: FundraisingInitiative | null | undefined;
    certificates?: DonationCertificate[] | undefined;
    suscripcion?: Sponsorship | null | undefined;
  })[];
  sponsorships: Sponsorship[];
  certificates: DonationCertificate[];
}

// ==========================================
// PURE VALIDATORS & ASSERTION FUNCTIONS
// ==========================================

export function validateLookupDonorDTO(input: unknown): ValidationResult<LookupDonorDto> {
  const details: ValidationErrorDetail[] = [];
  if (!input || typeof input !== 'object') {
    details.push({ field: 'body', message: 'Request body must be a valid JSON object' });
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  const data = input as Record<string, unknown>;
  const rawDoc = data['documento'] ?? data['numero_documento'] ?? data['numero_identificacion'];
  const documentoRaw =
    typeof rawDoc === 'string'
      ? rawDoc.trim().replace(/[\s.]/g, '')
      : undefined;
  const rawEmail = data['email'] ?? data['correo'] ?? data['correo_usuario'];
  const emailRaw =
    typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : undefined;
  const rawTipoDoc = data['tipo_documento'];
  const tipoDocRaw =
    typeof rawTipoDoc === 'string'
      ? (rawTipoDoc.trim().toUpperCase() as DocumentType)
      : undefined;

  if (!documentoRaw && !emailRaw) {
    details.push({
      field: 'documento',
      message: 'Debe proporcionar al menos un documento o un correo electrónico',
    });
  }

  if (documentoRaw) {
    if (documentoRaw.length < 4 || documentoRaw.length > 20 || !DOC_NUMBER_REGEX.test(documentoRaw)) {
      details.push({
        field: 'documento',
        message: 'El número de documento debe tener entre 4 y 20 caracteres',
      });
    }
    if (tipoDocRaw && !VALID_DOC_TYPES.has(tipoDocRaw)) {
      details.push({
        field: 'tipo_documento',
        message: `tipo_documento must be one of: ${Array.from(VALID_DOC_TYPES).join(', ')}`,
      });
    }
  }

  if (emailRaw && !EMAIL_REGEX.test(emailRaw)) {
    details.push({ field: 'email', message: 'El correo electrónico no es válido' });
  }

  if (details.length > 0) {
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  return {
    isValid: true,
    value: {
      ...(tipoDocRaw ? { tipo_documento: tipoDocRaw } : {}),
      ...(documentoRaw ? { documento: documentoRaw } : {}),
      ...(emailRaw ? { email: emailRaw } : {}),
    },
  };
}

export function assertValidLookupDonorDTO(input: unknown): LookupDonorDto {
  const result = validateLookupDonorDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Validation failed for lookup-donor', result.details ?? []);
  }
  return result.value;
}

export function validateRegisterDonorDTO(input: unknown): ValidationResult<RegisterDonorDto> {
  const details: ValidationErrorDetail[] = [];
  if (!input || typeof input !== 'object') {
    details.push({ field: 'body', message: 'Request body must be a valid JSON object' });
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  const data = input as Record<string, unknown>;

  // nombre (accepts nombre or nombre_razon_social)
  const rawNombre = data['nombre'] ?? data['nombre_razon_social'] ?? '';
  const nombre = typeof rawNombre === 'string' ? rawNombre.trim() : '';
  if (nombre.length < 2 || nombre.length > 150) {
    details.push({ field: 'nombre', message: 'El nombre debe tener entre 2 y 150 caracteres' });
  }

  // email (accepts email, correo, or correo_usuario)
  const rawEmail = data['email'] ?? data['correo'] ?? data['correo_usuario'] ?? '';
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  if (!EMAIL_REGEX.test(email)) {
    details.push({ field: 'email', message: 'El correo electrónico no es válido' });
  }

  // password (accepts password, contraseña, or contraseña_usuario)
  const rawPassword = data['password'] ?? data['contraseña'] ?? data['contraseña_usuario'] ?? '';
  const password = typeof rawPassword === 'string' ? rawPassword : '';
  if (!PASSWORD_REGEX.test(password)) {
    details.push({
      field: 'password',
      message:
        'La contraseña debe tener al menos 8 caracteres e incluir mayúsculas, minúsculas, números y un carácter especial',
    });
  }

  // tipo_documento
  const rawTipoDoc = data['tipo_documento'] ?? '';
  const tipoDoc =
    typeof rawTipoDoc === 'string'
      ? (rawTipoDoc.trim().toUpperCase() as DocumentType)
      : ('' as DocumentType);
  if (!VALID_DOC_TYPES.has(tipoDoc)) {
    details.push({
      field: 'tipo_documento',
      message: `tipo_documento must be one of: ${Array.from(VALID_DOC_TYPES).join(', ')}`,
    });
  }

  // numero_documento (accepts numero_documento, documento, or numero_identificacion)
  const rawDocNum = data['numero_documento'] ?? data['documento'] ?? data['numero_identificacion'] ?? '';
  const docNum =
    typeof rawDocNum === 'string'
      ? rawDocNum.trim().replace(/[\s.]/g, '')
      : '';
  if (docNum.length < 4 || docNum.length > 20 || !DOC_NUMBER_REGEX.test(docNum)) {
    details.push({
      field: 'numero_documento',
      message: 'El número de documento debe tener entre 4 y 20 caracteres',
    });
  }

  // tipo_persona (optional, default NATURAL)
  let tipoPersona: PersonaType = 'NATURAL';
  if (data['tipo_persona'] !== undefined && data['tipo_persona'] !== null) {
    const rawPersona =
      typeof data['tipo_persona'] === 'string' ? data['tipo_persona'].trim().toUpperCase() : '';
    if (!VALID_PERSONA_TYPES.has(rawPersona)) {
      details.push({
        field: 'tipo_persona',
        message: "tipo_persona must be either 'NATURAL' or 'JURIDICA'",
      });
    } else {
      tipoPersona = rawPersona as PersonaType;
    }
  }

  // celular (optional)
  let celular: string | null = null;
  if (data['celular'] !== undefined && data['celular'] !== null) {
    if (typeof data['celular'] === 'string') {
      const sanitizedPhone = data['celular'].trim().replace(/[\s()-]/g, '');
      if (sanitizedPhone.length > 0) {
        if (!PHONE_REGEX.test(sanitizedPhone)) {
          details.push({ field: 'celular', message: 'El celular debe contener entre 7 y 15 dígitos' });
        } else {
          celular = sanitizedPhone;
        }
      }
    }
  }

  // ciudad (optional)
  let ciudad: string | null = null;
  if (data['ciudad'] !== undefined && data['ciudad'] !== null) {
    if (typeof data['ciudad'] === 'string') {
      ciudad = data['ciudad'].trim() || null;
    }
  }

  if (details.length > 0) {
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  return {
    isValid: true,
    value: {
      nombre,
      email,
      password,
      tipo_documento: tipoDoc,
      numero_documento: docNum,
      tipo_persona: tipoPersona,
      celular,
      ciudad,
    },
  };
}

export function assertValidRegisterDonorDTO(input: unknown): RegisterDonorDto {
  const result = validateRegisterDonorDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Validation failed for register-donor', result.details ?? []);
  }
  return result.value;
}

export function validateQuickRegisterDonorDTO(
  input: unknown
): ValidationResult<QuickRegisterDonorDto> {
  const details: ValidationErrorDetail[] = [];
  if (!input || typeof input !== 'object') {
    details.push({ field: 'body', message: 'Request body must be a valid JSON object' });
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  const data = input as Record<string, unknown>;

  const rawNombre = data['nombre'] ?? data['nombre_razon_social'] ?? '';
  const nombre = typeof rawNombre === 'string' ? rawNombre.trim() : '';
  if (nombre.length < 2 || nombre.length > 150) {
    details.push({ field: 'nombre', message: 'El nombre debe tener entre 2 y 150 caracteres' });
  }

  const rawEmail = data['email'] ?? data['correo'] ?? data['correo_usuario'] ?? '';
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  if (!EMAIL_REGEX.test(email)) {
    details.push({ field: 'email', message: 'El correo electrónico no es válido' });
  }

  const rawPassword = data['password'] ?? data['contraseña'] ?? data['contraseña_usuario'] ?? '';
  const password = typeof rawPassword === 'string' ? rawPassword : '';
  if (!PASSWORD_REGEX.test(password)) {
    details.push({
      field: 'password',
      message:
        'La contraseña debe tener al menos 8 caracteres e incluir mayúsculas, minúsculas, números y un carácter especial',
    });
  }

  const rawTipoDoc = data['tipo_documento'] ?? 'CC';
  const tipoDoc =
    typeof rawTipoDoc === 'string'
      ? (rawTipoDoc.trim().toUpperCase() as DocumentType)
      : ('CC' as DocumentType);
  if (!VALID_DOC_TYPES.has(tipoDoc)) {
    details.push({
      field: 'tipo_documento',
      message: `tipo_documento must be one of: ${Array.from(VALID_DOC_TYPES).join(', ')}`,
    });
  }

  const rawDocNum =
    data['numero_documento'] ?? data['documento'] ?? data['numero_identificacion'] ?? '';
  const docNum =
    typeof rawDocNum === 'string' ? rawDocNum.trim().replace(/[\s.]/g, '') : '';
  if (docNum.length < 4 || docNum.length > 20 || !DOC_NUMBER_REGEX.test(docNum)) {
    details.push({
      field: 'numero_documento',
      message: 'El número de documento debe tener entre 4 y 20 caracteres',
    });
  }

  let tipoPersona: PersonaType = tipoDoc === 'NIT' ? 'JURIDICA' : 'NATURAL';
  if (data['tipo_persona'] !== undefined && data['tipo_persona'] !== null) {
    const rawPersona =
      typeof data['tipo_persona'] === 'string' ? data['tipo_persona'].trim().toUpperCase() : '';
    if (VALID_PERSONA_TYPES.has(rawPersona)) {
      tipoPersona = rawPersona as PersonaType;
    }
  }

  let celular: string | null = null;
  if (typeof data['celular'] === 'string') {
    const sanitizedPhone = data['celular'].trim().replace(/[\s()-]/g, '');
    if (sanitizedPhone.length > 0 && PHONE_REGEX.test(sanitizedPhone)) {
      celular = sanitizedPhone;
    }
  }

  let ciudad: string | null = null;
  if (typeof data['ciudad'] === 'string') {
    ciudad = data['ciudad'].trim() || null;
  }

  if (details.length > 0) {
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  return {
    isValid: true,
    value: {
      nombre,
      email,
      password,
      tipo_documento: tipoDoc,
      numero_documento: docNum,
      tipo_persona: tipoPersona,
      celular,
      ciudad,
    },
  };
}

export function assertValidQuickRegisterDonorDTO(input: unknown): QuickRegisterDonorDto {
  const result = validateQuickRegisterDonorDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Validation failed for quick-register', result.details ?? []);
  }
  return result.value;
}

export function validateLoginDTO(input: unknown): ValidationResult<LoginDto> {
  const details: ValidationErrorDetail[] = [];
  if (!input || typeof input !== 'object') {
    details.push({ field: 'body', message: 'Request body must be a valid JSON object' });
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  const data = input as Record<string, unknown>;
  const rawEmail = data['email'] ?? data['correo'] ?? data['correo_usuario'] ?? data['identificador'] ?? '';
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  const rawPass = data['password'] ?? data['contraseña'] ?? data['contraseña_usuario'] ?? '';
  const password = typeof rawPass === 'string' ? rawPass : '';

  if (!email || !EMAIL_REGEX.test(email)) {
    details.push({ field: 'email', message: 'A valid email address is required' });
  }

  if (!password || password.length === 0) {
    details.push({ field: 'password', message: 'Password is required' });
  }

  if (details.length > 0) {
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  return {
    isValid: true,
    value: { email, password },
  };
}

export function assertValidLoginDTO(input: unknown): LoginDto {
  const result = validateLoginDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Validation failed for login', result.details ?? []);
  }
  return result.value;
}

export function validateChangePasswordDTO(input: unknown): ValidationResult<ChangePasswordDto> {
  const details: ValidationErrorDetail[] = [];
  if (!input || typeof input !== 'object') {
    details.push({ field: 'body', message: 'Request body must be a valid JSON object' });
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  const data = input as Record<string, unknown>;
  const rawCurrent = data['contrasenaActual'] ?? data['contraseña_actual'] ?? data['passwordActual'] ?? '';
  const contrasenaActual = typeof rawCurrent === 'string' ? rawCurrent : '';
  const rawNew = data['nuevaContrasena'] ?? data['nueva_contraseña'] ?? data['nuevaPassword'] ?? '';
  const nuevaContrasena = typeof rawNew === 'string' ? rawNew : '';

  if (!contrasenaActual || contrasenaActual.length === 0) {
    details.push({ field: 'contrasenaActual', message: 'La contraseña actual es requerida' });
  }

  if (!PASSWORD_REGEX.test(nuevaContrasena)) {
    details.push({
      field: 'nuevaContrasena',
      message:
        'La nueva contraseña debe tener al menos 8 caracteres e incluir mayúsculas, minúsculas, números y un carácter especial',
    });
  }

  if (details.length > 0) {
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  return {
    isValid: true,
    value: { contrasenaActual, nuevaContrasena },
  };
}

export function assertValidChangePasswordDTO(input: unknown): ChangePasswordDto {
  const result = validateChangePasswordDTO(input);
  if (!result.isValid || !result.value) {
    throw new ValidationError('Validation failed for change password', result.details ?? []);
  }
  return result.value;
}

export function validateUpdateMySponsorshipDTO(
  input: unknown
): ValidationResult<UpdateMySponsorshipDto> {
  const details: ValidationErrorDetail[] = [];
  if (!input || typeof input !== 'object') {
    details.push({ field: 'body', message: 'Request body must be a valid JSON object' });
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  const data = input as Record<string, unknown>;
  const result: UpdateMySponsorshipDto = {};

  if (data['estado'] !== undefined && data['estado'] !== null) {
    const estadoStr = String(data['estado']).trim().toUpperCase();
    if (!['ACTIVA', 'PAUSADA', 'CANCELADA'].includes(estadoStr)) {
      details.push({
        field: 'estado',
        message: 'Estado de suscripción inválido. Valores permitidos: ACTIVA, PAUSADA, CANCELADA',
      });
    } else {
      result.estado = estadoStr as 'ACTIVA' | 'PAUSADA' | 'CANCELADA';
    }
  }

  const rawMonto = data['monto'] ?? data['cuota_mensual'];
  if (rawMonto !== undefined && rawMonto !== null) {
    const monto = Number(rawMonto);
    if (isNaN(monto) || monto <= 0) {
      details.push({
        field: 'monto',
        message: 'La cuota mensual debe ser un número mayor a 0',
      });
    } else {
      result.monto = monto;
      result.cuota_mensual = monto;
    }
  }

  if (data['dia_cobro'] !== undefined && data['dia_cobro'] !== null) {
    const dia = Number(data['dia_cobro']);
    if (isNaN(dia) || !Number.isInteger(dia) || dia < 1 || dia > 31) {
      details.push({
        field: 'dia_cobro',
        message: 'El día de cobro debe ser un número entero entre 1 y 31',
      });
    } else {
      result.dia_cobro = dia;
    }
  }

  if (data['frecuencia'] !== undefined && data['frecuencia'] !== null) {
    const freqStr = String(data['frecuencia']).trim().toUpperCase();
    if (!['MENSUAL', 'ANUAL', 'MONTHLY', 'ANNUAL'].includes(freqStr)) {
      details.push({
        field: 'frecuencia',
        message: 'La frecuencia debe ser MENSUAL o ANUAL',
      });
    } else {
      result.frecuencia = freqStr === 'ANUAL' || freqStr === 'ANNUAL' ? 'ANUAL' : 'MENSUAL';
    }
  }

  if (data['pago_automatico'] !== undefined && data['pago_automatico'] !== null) {
    if (typeof data['pago_automatico'] === 'boolean') {
      result.pago_automatico = data['pago_automatico'];
    } else if (typeof data['pago_automatico'] === 'string') {
      const normalized = data['pago_automatico'].trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') {
        result.pago_automatico = true;
      } else if (normalized === 'false' || normalized === '0') {
        result.pago_automatico = false;
      } else {
        details.push({
          field: 'pago_automatico',
          message: 'pago_automatico debe ser un valor booleano (true o false)',
        });
      }
    } else {
      details.push({
        field: 'pago_automatico',
        message: 'pago_automatico debe ser un valor booleano (true o false)',
      });
    }
  }

  if (data['token_metodo_pago'] !== undefined) {
    result.token_metodo_pago =
      typeof data['token_metodo_pago'] === 'string' && data['token_metodo_pago'].trim().length > 0
        ? data['token_metodo_pago'].trim()
        : null;
  }

  if (details.length > 0) {
    return { isValid: false, errors: details.map((d) => `${d.field}: ${d.message}`), details };
  }

  return { isValid: true, value: result };
}

export function assertValidUpdateMySponsorshipDTO(input: unknown): UpdateMySponsorshipDto {
  const result = validateUpdateMySponsorshipDTO(input);
  if (!result.isValid || !result.value) {
    throw new BadRequestError(
      result.errors?.[0] || 'Validation failed for update sponsorship',
      result.details
    );
  }
  return result.value;
}
