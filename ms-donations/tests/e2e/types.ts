/**
 * Opaque-Box E2E Testing Types for ms-donations (Asisco Pay)
 */

export type PersonaType = 'NATURAL' | 'JURIDICA';
export type DocumentType = 'CC' | 'CE' | 'NIT' | 'PASAPORTE' | 'TI';
export type DonationType = 'MONETARIA' | 'EN_ESPECIE' | 'RECURRENTE_PADRINO';
export type TransactionStatus = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'ENTREGADA' | 'ANULADA';
export type DeliveryStatus = 'PENDIENTE_RECEPCION' | 'RECIBIDO' | 'ENTREGADO_COMUNIDAD';
export type CertificateType = 'COMPROBANTE_PAGO' | 'COMPROBANTE_INMEDIATO' | 'CERTIFICADO_TRIBUTARIO';

export interface DonorDTO {
  tipo_persona: PersonaType;
  tipo_documento: DocumentType;
  numero_documento: string;
  nombre_razon_social: string;
  correo: string;
  celular: string;
  ciudad: string;
  usuario_id?: string | null;
}

export interface CreateDonationDTO {
  donor: DonorDTO;
  tipo: DonationType;
  monto?: number | null;
  iniciativa_id?: string | null;
  descripcion_especie?: string | null;
  estado_entrega?: DeliveryStatus | null;
  requiere_certificado: boolean;
  habeas_data: boolean;
  dia_cobro?: number | null;
  token_metodo_pago?: string | null;
}

export interface CreateSponsorshipDTO {
  donor: DonorDTO;
  cuota_mensual: number;
  dia_cobro: number;
  token_metodo_pago?: string | null;
}

export interface WompiCheckoutPayload {
  reference: string;
  amountInCents: number;
  currency: string;
  signature: string;
  publicKey: string;
  redirectUrl?: string;
  expirationTime?: string;
}

export interface DonationRecord {
  id: string;
  donante_id?: string;
  usuario_id?: string | null;
  iniciativa_id?: string | null;
  suscripcion_id?: string | null;
  monto?: number | null;
  tipo: DonationType;
  medio_pago?: string | null;
  referencia: string;
  id_transaccion_pasarela?: string | null;
  estado_transaccion: TransactionStatus;
  descripcion_especie?: string | null;
  estado_entrega?: DeliveryStatus | null;
  requiere_certificado: boolean;
  fecha_autorizacion_datos?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface WompiWebhookTransaction {
  id: string;
  created_at?: string;
  finalized_at?: string | null;
  amount_in_cents: number;
  reference: string;
  customer_email: string;
  currency: string;
  payment_method_type: string;
  status: 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'PENDING';
  status_message?: string | null;
}

export interface WompiWebhookEvent {
  event: 'transaction.updated' | string;
  data: {
    transaction: WompiWebhookTransaction;
  };
  environment: 'test' | 'prod';
  signature?: {
    properties: string[];
    checksum: string;
  };
  timestamp: number;
  sent_at?: string;
}

export interface ApiResponse<T = any> {
  success?: boolean;
  status?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Array<{ field?: string; message: string }>;
  };
  [key: string]: any;
}

export interface HttpResponse<T = any> {
  status: number;
  statusText: string;
  headers: Headers;
  body: T;
  rawText: string;
  durationMs: number;
}

export interface TestCase {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  feature?: string;
  run: (ctx: TestContext) => Promise<void>;
}

export interface TestResult {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  feature?: string;
  passed: boolean;
  durationMs: number;
  error?: string;
}

export interface TestContext {
  baseUrl: string;
  dryRun: boolean;
  wompiIntegritySecret: string;
  wompiEventsSecret: string;
  wompiPublicKey: string;
  log: (msg: string) => void;
}
