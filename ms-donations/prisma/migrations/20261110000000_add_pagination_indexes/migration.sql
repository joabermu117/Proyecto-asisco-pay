-- CreateIndex
CREATE INDEX "Donor_createdAt_idx" ON "Donor"("createdAt");

-- CreateIndex
CREATE INDEX "Donation_createdAt_idx" ON "Donation"("createdAt");

-- CreateIndex
CREATE INDEX "Donation_tipo_createdAt_idx" ON "Donation"("tipo", "createdAt");

-- CreateIndex
CREATE INDEX "Sponsorship_createdAt_idx" ON "Sponsorship"("createdAt");

-- CreateIndex
CREATE INDEX "ContributorMessage_createdAt_idx" ON "ContributorMessage"("createdAt");

-- CreateIndex
CREATE INDEX "FundraisingInitiative_createdAt_idx" ON "FundraisingInitiative"("createdAt");

-- CreateIndex
CREATE INDEX "Evidence_fecha_registro_idx" ON "Evidence"("fecha_registro");

-- CreateIndex
CREATE INDEX "DonationCertificate_fecha_emision_idx" ON "DonationCertificate"("fecha_emision");
