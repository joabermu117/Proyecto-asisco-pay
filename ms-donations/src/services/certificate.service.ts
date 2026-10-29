// src/services/certificate.service.ts
import { prisma, type PrismaClient } from '../config/prisma.js';
import {
  type DonationCertificate,
  type Donation,
  type Donor,
  type Prisma,
} from '../generated/prisma/client.js';
import type {
  CreateCertificateDTO,
  UpdateCertificateDTO,
  SignCertificateDTO,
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
        tarjeta_profesional_contador: dto.tarjeta_profesional_contador ?? null,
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
    if (dto.tarjeta_profesional_contador !== undefined) {
      data.tarjeta_profesional_contador = dto.tarjeta_profesional_contador;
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
   */
  public async signCertificate(
    id: string,
    dto: SignCertificateDTO
  ): Promise<CertificateWithRelations> {
    await this.getCertificateById(id);

    return this.db.donationCertificate.update({
      where: { id },
      data: {
        firmado_por_contador: true,
        nombre_contador: dto.nombre_contador.trim(),
        tarjeta_profesional_contador: dto.tarjeta_profesional_contador.trim(),
        fecha_firma: dto.fecha_firma ? new Date(dto.fecha_firma) : new Date(),
        ...(dto.url_archivo !== undefined ? { url_archivo: dto.url_archivo } : {}),
      },
      include: {
        donacion: true,
        donante: true,
      },
    });
  }

  /**
   * Deletes a donation certificate by ID.
   */
  public async deleteCertificate(id: string): Promise<DonationCertificate> {
    await this.getCertificateById(id);

    return this.db.donationCertificate.delete({
      where: { id },
    });
  }
}

export const certificateService = new CertificateService();
