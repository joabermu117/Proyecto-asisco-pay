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
  CommunicationChannel,
  MessageDeliveryStatus,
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
  UpdateInitiativeDTO,
  InitiativeSummary,
  InitiativeDetail,
  InitiativeImpactReport,
  InitiativeEvidence,
  InitiativeEvidencePhoto,
} from './initiative.dto.js';

// Certificate DTOs and Validators
export type {
  CreateCertificateDTO,
  UpdateCertificateDTO,
  SignCertificateDTO,
  CertificateFilterDTO,
} from './certificate.dto.js';

export {
  validateCreateCertificateDTO,
  assertValidCreateCertificateDTO,
  assertValidSignCertificateDTO,
} from './certificate.dto.js';

// Contributor Message DTOs and Validators
export type {
  CreateContributorMessageDTO,
  UpdateContributorMessageDTO,
  UpdateMessageStatusDTO,
  ContributorMessageFilterDTO,
} from './contributor-message.dto.js';

export {
  validateCreateContributorMessageDTO,
  assertValidCreateContributorMessageDTO,
  assertValidUpdateMessageStatusDTO,
} from './contributor-message.dto.js';

// Impact Report DTOs and Validators
export type {
  CreateImpactReportDTO,
  UpdateImpactReportDTO,
  ImpactReportFilterDTO,
} from './impact-report.dto.js';

export {
  validateCreateImpactReportDTO,
  assertValidCreateImpactReportDTO,
} from './impact-report.dto.js';

// Evidence & Evidence Photo DTOs and Validators
export type {
  CreateEvidencePhotoInputDTO,
  CreateEvidencePhotoDTO,
  CreateEvidenceDTO,
  UpdateEvidenceDTO,
  EvidenceFilterDTO,
} from './evidence.dto.js';

export {
  validateCreateEvidenceDTO,
  validateCreateEvidencePhotoInputDTO,
  assertValidCreateEvidenceDTO,
  assertValidCreateEvidencePhotoInputDTO,
} from './evidence.dto.js';
