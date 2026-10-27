/**
 * Test Fixtures & Synthetic Data Generators for E2E Tests
 */
import type { CreateDonationDTO, CreateSponsorshipDTO, DonorDTO } from './types.js';

let counter = 1000;

/**
 * Generates a unique sequential identifier for run isolation
 */
export function nextSeq(): number {
  counter += 1;
  return counter;
}

/**
 * Generates random Colombian document number (7-10 digits)
 */
export function generateRandomDocNumber(): string {
  const seq = nextSeq();
  return `10${Math.floor(100000 + Math.random() * 900000)}${seq.toString().slice(-2)}`;
}

/**
 * Generates a valid random donor DTO
 */
export function generateDonor(overrides: Partial<DonorDTO> = {}): DonorDTO {
  const seq = nextSeq();
  const docNum = overrides.numero_documento || generateRandomDocNumber();

  return {
    tipo_persona: 'NATURAL',
    tipo_documento: 'CC',
    numero_documento: docNum,
    nombre_razon_social: `Benefactor E2E Test ${seq}`,
    correo: `donor_${seq}_${Date.now()}@asisco-test.org`,
    celular: `300${Math.floor(1000000 + Math.random() * 9000000)}`,
    ciudad: 'Bogotá',
    usuario_id: null,
    ...overrides,
  };
}

/**
 * Generates a valid monetary donation DTO
 */
export function generateMonetaryDonation(
  overrides: Partial<CreateDonationDTO> = {},
  donorOverrides: Partial<DonorDTO> = {}
): CreateDonationDTO {
  return {
    donor: generateDonor(donorOverrides),
    tipo: 'MONETARIA',
    monto: 50000,
    requiere_certificado: true,
    habeas_data: true,
    iniciativa_id: null,
    ...overrides,
  };
}

/**
 * Generates a valid in-kind donation DTO
 */
export function generateInKindDonation(
  overrides: Partial<CreateDonationDTO> = {},
  donorOverrides: Partial<DonorDTO> = {}
): CreateDonationDTO {
  const seq = nextSeq();
  return {
    donor: generateDonor(donorOverrides),
    tipo: 'EN_ESPECIE',
    descripcion_especie: `Donación de 10 paquetes de insumos didácticos y escolares para jornada comunitaria #${seq}`,
    estado_entrega: 'PENDIENTE_RECEPCION',
    requiere_certificado: true,
    habeas_data: true,
    iniciativa_id: null,
    ...overrides,
  };
}

/**
 * Generates a valid sponsorship DTO
 */
export function generateSponsorship(
  overrides: Partial<CreateSponsorshipDTO> = {},
  donorOverrides: Partial<DonorDTO> = {}
): CreateSponsorshipDTO {
  return {
    donor: generateDonor(donorOverrides),
    cuota_mensual: 75000,
    dia_cobro: 15,
    token_metodo_pago: `tok_test_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    ...overrides,
  };
}

/**
 * Extracts data payload whether wrapped in `{ success: true, data: ... }` or direct
 */
export function unwrapData<T = any>(body: any): T {
  if (body && typeof body === 'object') {
    if ('data' in body && body.data !== undefined) {
      return body.data as T;
    }
  }
  return body as T;
}
