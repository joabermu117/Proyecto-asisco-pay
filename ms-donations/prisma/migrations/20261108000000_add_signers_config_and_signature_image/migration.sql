-- AlterTable: Add Revisor Fiscal cedula and signature image columns to DonationCertificate
ALTER TABLE "DonationCertificate"
ADD COLUMN IF NOT EXISTS "cedula_contador" TEXT,
ADD COLUMN IF NOT EXISTS "firma_contador_imagen" TEXT;

-- CreateTable: CertificateSignersConfig for persistent institutional signers and signature images
CREATE TABLE IF NOT EXISTS "CertificateSignersConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "nombre_revisor_fiscal" TEXT NOT NULL,
    "cargo_revisor_fiscal" TEXT NOT NULL DEFAULT 'Revisor fiscal',
    "cedula_revisor_fiscal" TEXT,
    "tarjeta_profesional_revisor_fiscal" TEXT NOT NULL,
    "firma_revisor_fiscal_imagen" TEXT,
    "nombre_representante_legal" TEXT NOT NULL,
    "cargo_representante_legal" TEXT NOT NULL DEFAULT 'Representante legal',
    "cedula_representante_legal" TEXT,
    "firma_representante_legal_imagen" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CertificateSignersConfig_pkey" PRIMARY KEY ("id")
);
