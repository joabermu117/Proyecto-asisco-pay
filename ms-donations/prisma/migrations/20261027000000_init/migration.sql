-- CreateEnum
CREATE TYPE "TipoPersona" AS ENUM ('NATURAL', 'JURIDICA');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('CC', 'CE', 'NIT', 'PP', 'PASAPORTE', 'TI', 'DNI');

-- CreateEnum
CREATE TYPE "TipoDonacion" AS ENUM ('MONETARIA', 'EN_ESPECIE', 'RECURRENTE_PADRINO');

-- CreateEnum
CREATE TYPE "EstadoTransaccion" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'ENTREGADA', 'ANULADA');

-- CreateEnum
CREATE TYPE "EstadoEntrega" AS ENUM ('PENDIENTE_ENTREGA', 'PENDIENTE_RECEPCION', 'RECIBIDO', 'VERIFICADO', 'ENTREGADO_COMUNIDAD', 'CANCELADO');

-- CreateEnum
CREATE TYPE "EstadoSuscripcion" AS ENUM ('ACTIVA', 'PAUSADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "EstadoIniciativa" AS ENUM ('BORRADOR', 'ACTIVA', 'FINALIZADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoCertificado" AS ENUM ('COMPROBANTE_PAGO', 'CERTIFICADO_TRIBUTARIO');

-- CreateEnum
CREATE TYPE "CanalComunicacion" AS ENUM ('EMAIL', 'SMS', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "EstadoEnvio" AS ENUM ('PENDIENTE', 'ENVIADO', 'FALLIDO');

-- CreateTable
CREATE TABLE "Donor" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT,
    "tipo_persona" "TipoPersona" NOT NULL,
    "tipo_documento" "TipoDocumento" NOT NULL,
    "numero_documento" TEXT NOT NULL,
    "nombre_razon_social" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "celular" TEXT,
    "ciudad" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Donor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Donation" (
    "id" TEXT NOT NULL,
    "donante_id" TEXT NOT NULL,
    "usuario_id" TEXT,
    "iniciativa_id" TEXT,
    "suscripcion_id" TEXT,
    "monto" DECIMAL(12,2),
    "tipo" "TipoDonacion" NOT NULL,
    "medio_pago" TEXT,
    "referencia" TEXT NOT NULL,
    "id_transaccion_pasarela" TEXT,
    "estado_transaccion" "EstadoTransaccion" NOT NULL DEFAULT 'PENDIENTE',
    "descripcion_especie" TEXT,
    "estado_entrega" "EstadoEntrega",
    "requiere_certificado" BOOLEAN NOT NULL DEFAULT false,
    "fecha_autorizacion_datos" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Donation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sponsorship" (
    "id" TEXT NOT NULL,
    "donante_id" TEXT NOT NULL,
    "usuario_id" TEXT,
    "cuota_mensual" DECIMAL(12,2) NOT NULL,
    "dia_cobro" INTEGER NOT NULL,
    "estado" "EstadoSuscripcion" NOT NULL DEFAULT 'ACTIVA',
    "token_metodo_pago" TEXT,
    "fecha_inicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_fin" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sponsorship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundraisingInitiative" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "objetivo" TEXT NOT NULL,
    "meta_monto" DECIMAL(12,2) NOT NULL,
    "monto_recaudado" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "fecha_inicio" TIMESTAMP(3) NOT NULL,
    "fecha_fin" TIMESTAMP(3),
    "estado" "EstadoIniciativa" NOT NULL DEFAULT 'BORRADOR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FundraisingInitiative_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImpactReport" (
    "id" TEXT NOT NULL,
    "iniciativa_id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "resumen" TEXT NOT NULL,
    "fecha_publicacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImpactReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" TEXT NOT NULL,
    "reporte_impacto_id" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "fecha_registro" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidencePhoto" (
    "id" TEXT NOT NULL,
    "evidencia_id" TEXT NOT NULL,
    "url_foto" TEXT NOT NULL,
    "caption" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidencePhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonationCertificate" (
    "id" TEXT NOT NULL,
    "donacion_id" TEXT NOT NULL,
    "donante_id" TEXT NOT NULL,
    "tipo_certificado" "TipoCertificado" NOT NULL,
    "numero_consecutivo" TEXT NOT NULL,
    "url_archivo" TEXT,
    "firmado_por_contador" BOOLEAN NOT NULL DEFAULT false,
    "nombre_contador" TEXT,
    "tarjeta_profesional_contador" TEXT,
    "fecha_emision" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_firma" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DonationCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContributorMessage" (
    "id" TEXT NOT NULL,
    "donante_id" TEXT NOT NULL,
    "donacion_id" TEXT,
    "tipo_canal" "CanalComunicacion" NOT NULL,
    "asunto" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL,
    "estado_envio" "EstadoEnvio" NOT NULL DEFAULT 'PENDIENTE',
    "fecha_envio" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContributorMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Donor_correo_idx" ON "Donor"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "Donor_tipo_documento_numero_documento_key" ON "Donor"("tipo_documento", "numero_documento");

-- CreateIndex
CREATE UNIQUE INDEX "Donation_referencia_key" ON "Donation"("referencia");

-- CreateIndex
CREATE INDEX "Donation_donante_id_idx" ON "Donation"("donante_id");

-- CreateIndex
CREATE INDEX "Donation_estado_transaccion_idx" ON "Donation"("estado_transaccion");

-- CreateIndex
CREATE INDEX "Donation_iniciativa_id_idx" ON "Donation"("iniciativa_id");

-- CreateIndex
CREATE INDEX "Donation_suscripcion_id_idx" ON "Donation"("suscripcion_id");

-- CreateIndex
CREATE INDEX "Sponsorship_donante_id_idx" ON "Sponsorship"("donante_id");

-- CreateIndex
CREATE INDEX "Sponsorship_estado_idx" ON "Sponsorship"("estado");

-- CreateIndex
CREATE INDEX "FundraisingInitiative_estado_idx" ON "FundraisingInitiative"("estado");

-- CreateIndex
CREATE INDEX "ImpactReport_iniciativa_id_idx" ON "ImpactReport"("iniciativa_id");

-- CreateIndex
CREATE INDEX "Evidence_reporte_impacto_id_idx" ON "Evidence"("reporte_impacto_id");

-- CreateIndex
CREATE INDEX "EvidencePhoto_evidencia_id_idx" ON "EvidencePhoto"("evidencia_id");

-- CreateIndex
CREATE UNIQUE INDEX "DonationCertificate_numero_consecutivo_key" ON "DonationCertificate"("numero_consecutivo");

-- CreateIndex
CREATE INDEX "DonationCertificate_donacion_id_idx" ON "DonationCertificate"("donacion_id");

-- CreateIndex
CREATE INDEX "DonationCertificate_donante_id_idx" ON "DonationCertificate"("donante_id");

-- CreateIndex
CREATE INDEX "DonationCertificate_tipo_certificado_idx" ON "DonationCertificate"("tipo_certificado");

-- CreateIndex
CREATE INDEX "ContributorMessage_donante_id_idx" ON "ContributorMessage"("donante_id");

-- CreateIndex
CREATE INDEX "ContributorMessage_donacion_id_idx" ON "ContributorMessage"("donacion_id");

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_donante_id_fkey" FOREIGN KEY ("donante_id") REFERENCES "Donor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_iniciativa_id_fkey" FOREIGN KEY ("iniciativa_id") REFERENCES "FundraisingInitiative"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_suscripcion_id_fkey" FOREIGN KEY ("suscripcion_id") REFERENCES "Sponsorship"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sponsorship" ADD CONSTRAINT "Sponsorship_donante_id_fkey" FOREIGN KEY ("donante_id") REFERENCES "Donor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImpactReport" ADD CONSTRAINT "ImpactReport_iniciativa_id_fkey" FOREIGN KEY ("iniciativa_id") REFERENCES "FundraisingInitiative"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_reporte_impacto_id_fkey" FOREIGN KEY ("reporte_impacto_id") REFERENCES "ImpactReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidencePhoto" ADD CONSTRAINT "EvidencePhoto_evidencia_id_fkey" FOREIGN KEY ("evidencia_id") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationCertificate" ADD CONSTRAINT "DonationCertificate_donacion_id_fkey" FOREIGN KEY ("donacion_id") REFERENCES "Donation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonationCertificate" ADD CONSTRAINT "DonationCertificate_donante_id_fkey" FOREIGN KEY ("donante_id") REFERENCES "Donor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributorMessage" ADD CONSTRAINT "ContributorMessage_donante_id_fkey" FOREIGN KEY ("donante_id") REFERENCES "Donor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributorMessage" ADD CONSTRAINT "ContributorMessage_donacion_id_fkey" FOREIGN KEY ("donacion_id") REFERENCES "Donation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
