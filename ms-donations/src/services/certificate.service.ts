import { notificationClient } from './notification-client.service.js';
// src/services/certificate.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  TipoCertificado,
  type DonationCertificate,
  type CertificateSignersConfig,
  type Donation,
  type Donor,
  type Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateCertificateDTO,
  UpdateCertificateDTO,
  SignCertificateDTO,
  SignersConfigDTO,
  CertificateFilterDTO,
} from '../dtos/certificate.dto.js';
import { NotFoundError, BadRequestError } from '../utils/errors.js';

export interface CertificateWithRelations extends DonationCertificate {
  donacion?: Donation | undefined;
  donante?: Donor | undefined;
}

export class CertificateService {
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Retrieves the persistent institutional signers configuration from PostgreSQL.
   */
  public async getSignersConfig(): Promise<CertificateSignersConfig | null> {
    return this.db.certificateSignersConfig.findUnique({
      where: { id: 'default' },
    });
  }

  /**
   * Saves or updates the persistent institutional signers configuration (Revisor Fiscal & Representante Legal)
   * and their digital signature images in PostgreSQL.
   */
  public async upsertSignersConfig(
    dto: SignersConfigDTO
  ): Promise<CertificateSignersConfig> {
    return this.db.certificateSignersConfig.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        nombre_revisor_fiscal: dto.nombre_revisor_fiscal,
        cargo_revisor_fiscal: dto.cargo_revisor_fiscal ?? 'Revisor fiscal',
        cedula_revisor_fiscal: dto.cedula_revisor_fiscal ?? null,
        tarjeta_profesional_revisor_fiscal: dto.tarjeta_profesional_revisor_fiscal,
        firma_revisor_fiscal_imagen: dto.firma_revisor_fiscal_imagen ?? null,
        nombre_representante_legal: dto.nombre_representante_legal,
        cargo_representante_legal: dto.cargo_representante_legal ?? 'Representante legal',
        cedula_representante_legal: dto.cedula_representante_legal ?? null,
        firma_representante_legal_imagen: dto.firma_representante_legal_imagen ?? null,
      },
      update: {
        nombre_revisor_fiscal: dto.nombre_revisor_fiscal,
        cargo_revisor_fiscal: dto.cargo_revisor_fiscal ?? 'Revisor fiscal',
        cedula_revisor_fiscal: dto.cedula_revisor_fiscal ?? null,
        tarjeta_profesional_revisor_fiscal: dto.tarjeta_profesional_revisor_fiscal,
        ...(dto.firma_revisor_fiscal_imagen !== undefined
          ? { firma_revisor_fiscal_imagen: dto.firma_revisor_fiscal_imagen }
          : {}),
        nombre_representante_legal: dto.nombre_representante_legal,
        cargo_representante_legal: dto.cargo_representante_legal ?? 'Representante legal',
        cedula_representante_legal: dto.cedula_representante_legal ?? null,
        ...(dto.firma_representante_legal_imagen !== undefined
          ? { firma_representante_legal_imagen: dto.firma_representante_legal_imagen }
          : {}),
      },
    });
  }

  /**
   * Lists donation certificates with optional filters.
   */
  public async getAllCertificates(
    filter?: CertificateFilterDTO
  ): Promise<CertificateWithRelations[]> {
    const where: Prisma.DonationCertificateWhereInput = {};

    if (filter?.donante_id) {
      where.donante_id = filter.donante_id;
    }
    if (filter?.donacion_id) {
      where.donacion_id = filter.donacion_id;
    }
    if (filter?.tipo_certificado) {
      where.tipo_certificado = filter.tipo_certificado;
    }
    if (filter?.firmado_por_contador !== undefined) {
      where.firmado_por_contador = filter.firmado_por_contador;
    }

    return this.db.donationCertificate.findMany({
      where,
      include: {
        donacion: true,
        donante: true,
      },
      orderBy: { fecha_emision: 'desc' },
    });
  }

  /**
   * Retrieves a single certificate by primary key UUID.
   */
  public async getCertificateById(id: string): Promise<CertificateWithRelations> {
    const certificate = await this.db.donationCertificate.findUnique({
      where: { id },
      include: {
        donacion: true,
        donante: true,
      },
    });

    if (!certificate) {
      throw new NotFoundError(`Donation certificate with ID '${id}' not found`);
    }

    return certificate;
  }

  /**
   * Retrieves a single certificate by unique consecutive number.
   */
  public async getCertificateByConsecutivo(
    numeroConsecutivo: string
  ): Promise<CertificateWithRelations> {
    const certificate = await this.db.donationCertificate.findUnique({
      where: { numero_consecutivo: numeroConsecutivo },
      include: {
        donacion: true,
        donante: true,
      },
    });

    if (!certificate) {
      throw new NotFoundError(
        `Donation certificate with numero_consecutivo '${numeroConsecutivo}' not found`
      );
    }

    return certificate;
  }

  /**
   * Creates a new donation certificate (payment receipt or tax certificate).
   * Automatically generates numero_consecutivo if omitted.
   */
  public async createCertificate(
    dto: CreateCertificateDTO
  ): Promise<CertificateWithRelations> {
    const donation = await this.db.donation.findUnique({
      where: { id: dto.donacion_id },
    });

    if (!donation) {
      throw new NotFoundError(`Donation with ID '${dto.donacion_id}' not found`);
    }

    const consecutive =
      dto.numero_consecutivo && dto.numero_consecutivo.trim().length > 0
        ? dto.numero_consecutivo.trim()
        : `CERT-${Date.now()}-${dto.donacion_id.slice(-6).toUpperCase()}`;

    const isSigned = Boolean(dto.firmado_por_contador);
    if (isSigned && (!dto.nombre_contador || !dto.tarjeta_profesional_contador)) {
      throw new BadRequestError(
        'Accountant name and professional card number are required when certificate is signed'
      );
    }

    let storedConfig: CertificateSignersConfig | null = null;
    if (isSigned && (!dto.cedula_contador || !dto.firma_contador_imagen)) {
      storedConfig = await this.getSignersConfig().catch(() => null);
    }

    const fechaFirma = dto.fecha_firma
      ? new Date(dto.fecha_firma)
      : isSigned
        ? new Date()
        : null;

    return this.db.donationCertificate.create({
      data: {
        donacion_id: dto.donacion_id,
        donante_id: dto.donante_id,
        tipo_certificado: dto.tipo_certificado,
        numero_consecutivo: consecutive,
        url_archivo: dto.url_archivo ?? null,
        firmado_por_contador: isSigned,
        nombre_contador: dto.nombre_contador ?? null,
        cedula_contador:
          dto.cedula_contador ?? storedConfig?.cedula_revisor_fiscal ?? null,
        tarjeta_profesional_contador: dto.tarjeta_profesional_contador ?? null,
        firma_contador_imagen:
          dto.firma_contador_imagen ??
          storedConfig?.firma_revisor_fiscal_imagen ??
          null,
        fecha_emision: dto.fecha_emision ? new Date(dto.fecha_emision) : new Date(),
        fecha_firma: fechaFirma,
      },
      include: {
        donacion: true,
        donante: true,
      },
    });
  }

  /**
   * Updates an existing donation certificate.
   */
  public async updateCertificate(
    id: string,
    dto: UpdateCertificateDTO
  ): Promise<CertificateWithRelations> {
    await this.getCertificateById(id);

    const data: Prisma.DonationCertificateUpdateInput = {};

    if (dto.tipo_certificado !== undefined) {
      data.tipo_certificado = dto.tipo_certificado;
    }
    if (dto.url_archivo !== undefined) {
      data.url_archivo = dto.url_archivo;
    }
    if (dto.firmado_por_contador !== undefined) {
      data.firmado_por_contador = dto.firmado_por_contador;
    }
    if (dto.nombre_contador !== undefined) {
      data.nombre_contador = dto.nombre_contador;
    }
    if (dto.cedula_contador !== undefined) {
      data.cedula_contador = dto.cedula_contador;
    }
    if (dto.tarjeta_profesional_contador !== undefined) {
      data.tarjeta_profesional_contador = dto.tarjeta_profesional_contador;
    }
    if (dto.firma_contador_imagen !== undefined) {
      data.firma_contador_imagen = dto.firma_contador_imagen;
    }
    if (dto.fecha_firma !== undefined) {
      data.fecha_firma = dto.fecha_firma ? new Date(dto.fecha_firma) : null;
    }

    return this.db.donationCertificate.update({
      where: { id },
      data,
      include: {
        donacion: true,
        donante: true,
      },
    });
  }

  /**
   * Signs a certificate with accountant credentials (Art. 125-1 E.T.).
   * Persists nombre_contador, cedula_contador, tarjeta_profesional_contador, and firma_contador_imagen
   * directly into DonationCertificate in PostgreSQL.
   */
  public async signCertificate(
    id: string,
    dto: SignCertificateDTO
  ): Promise<CertificateWithRelations> {
    const existing = await this.getCertificateById(id);
    const fechaFirma = dto.fecha_firma ? new Date(dto.fecha_firma) : new Date();

    const storedConfig = await this.getSignersConfig().catch(() => null);
    const cedulaContador =
      dto.cedula_contador ?? storedConfig?.cedula_revisor_fiscal ?? null;
    const firmaContadorImagen =
      dto.firma_contador_imagen ??
      storedConfig?.firma_revisor_fiscal_imagen ??
      null;

    // Check if there is also a companion CERTIFICADO_TRIBUTARIO for the same donation
    if (
      existing.tipo_certificado === TipoCertificado.COMPROBANTE_PAGO &&
      existing.donacion_id
    ) {
      const siblingTaxCert = await this.db.donationCertificate.findFirst({
        where: {
          donacion_id: existing.donacion_id,
          tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
        },
      });

      if (siblingTaxCert) {
        const res = await this.db.donationCertificate.update({
          where: { id: siblingTaxCert.id },
          data: {
            firmado_por_contador: true,
            nombre_contador: dto.nombre_contador.trim(),
            cedula_contador: cedulaContador,
            tarjeta_profesional_contador: dto.tarjeta_profesional_contador.trim(),
            firma_contador_imagen: firmaContadorImagen,
            fecha_firma: fechaFirma,
            ...(dto.url_archivo !== undefined ? { url_archivo: dto.url_archivo } : {}),
          },
          include: {
            donacion: true,
            donante: true,
          },
        });
        if (res?.donante?.correo) void this.dispatchTaxCertificateNotification(res);
        return res;
      }
    }

    const finalUpdated = await this.db.donationCertificate.update({
      where: { id },
      data: {
        tipo_certificado: TipoCertificado.CERTIFICADO_TRIBUTARIO,
        firmado_por_contador: true,
        nombre_contador: dto.nombre_contador.trim(),
        cedula_contador: cedulaContador,
        tarjeta_profesional_contador: dto.tarjeta_profesional_contador.trim(),
        firma_contador_imagen: firmaContadorImagen,
        fecha_firma: fechaFirma,
        ...(dto.url_archivo !== undefined ? { url_archivo: dto.url_archivo } : {}),
      },
      include: {
        donacion: true,
        donante: true,
      },
    });

    if (finalUpdated?.donante?.correo) void this.dispatchTaxCertificateNotification(finalUpdated);
    return finalUpdated;
  }

  /**
   * Deletes a donation certificate by ID.
   */
  
  /**
   * Dispara el correo con el certificado tributario oficial firmado
   */
  private async dispatchTaxCertificateNotification(
    certificate: CertificateWithRelations
  ): Promise<void> {
    try {
      const donor = certificate.donante;
      if (!donor || !donor.correo) return;

      const donorName = donor.nombre_razon_social || 'Donante';
      const amountNum = Number(certificate.donacion?.monto ?? 0);

      // Registrar en ContributorMessage
      let messageRecord = null;
      try {
        messageRecord = await this.db.contributorMessage.create({
          data: {
            donante_id: donor.id,
            donacion_id: certificate.donacion_id,
            tipo_canal: 'EMAIL',
            asunto: `Certificado Tributario Firmado ${certificate.numero_consecutivo} - ASISCO UP`,
            cuerpo: `Certificado tributario ${certificate.numero_consecutivo} firmado por ${certificate.nombre_contador || 'Revisor Fiscal'}.`,
            estado_envio: 'PENDIENTE',
          },
        });
      } catch {
        // Fallback
      }

      await notificationClient.sendTaxCertificate({
        to: donor.correo,
        donorName,
        certificateNumber: certificate.numero_consecutivo,
        amount: amountNum,
        signerName: certificate.nombre_contador || 'Revisor Fiscal Autorizado',
        signerRole: `Revisor Fiscal · TP ${certificate.tarjeta_profesional_contador || ''}`,
        downloadUrl: certificate.url_archivo || undefined,
        messageId: messageRecord?.id,
      });
    } catch (err) {
      console.warn('[CertificateService] Error dispatching tax certificate notification:', err);
    }
  }

  public async deleteCertificate(id: string): Promise<DonationCertificate> {
    await this.getCertificateById(id);

    return this.db.donationCertificate.delete({
      where: { id },
    });
  }
}

export const certificateService = new CertificateService();
