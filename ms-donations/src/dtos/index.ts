// src/dtos/index.ts

// Common DTOs and Envelopes
export type {
  PersonaType,
  DocumentType,
  DonationType,
  TransactionStatus,
  DeliveryStatus,
  SponsorshipStatus,
  InitiativeStatus,
  CertificateType,
  ValidationErrorDetail,
  ValidationResult,
  ApiResponse,
  ApiErrorResponse,
} from './common.dto.js';

export {
  ValidationError,
  createSuccessResponse,
  createErrorResponse,
} from './common.dto.js';

// Donation DTOs and Validators
export type {
  CreateDonorDTO,
  DonorDTO,
  BaseDonationDTO,
  CreateMonetaryDonationDTO,
  CreateInKindDonationDTO,
  CreateSponsorshipDonationDTO,
  CreateDonationDTO,
  WompiCheckoutPayload,
  DonationCreationResult,
} from './donation.dto.js';

export {
  validateDonorDTO,
  assertValidDonorDTO,
  validateCreateDonationDTO,
  assertValidCreateDonationDTO,
} from './donation.dto.js';

// Sponsorship DTOs and Validators
export type {
  CreateSponsorshipDTO,
  SponsorshipResult,
} from './sponsorship.dto.js';

export {
  validateCreateSponsorshipDTO,
  assertValidCreateSponsorshipDTO,
} from './sponsorship.dto.js';

// Webhook DTOs and Validators
export type {
  WompiTransactionStatus,
  WompiWebhookTransaction,
  WompiWebhookSignature,
  WompiWebhookEvent,
  WebhookProcessingResult,
} from './webhook.dto.js';

export {
  validateWompiWebhookEvent,
  assertValidWompiWebhookEvent,
} from './webhook.dto.js';

// Initiative DTOs
export type {
  CreateInitiativeDTO,
  InitiativeSummary,
  InitiativeDetail,
  InitiativeImpactReport,
  InitiativeEvidence,
  InitiativeEvidencePhoto,
} from './initiative.dto.js';
