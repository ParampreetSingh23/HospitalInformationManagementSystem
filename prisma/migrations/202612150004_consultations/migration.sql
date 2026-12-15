-- CreateTable
CREATE TABLE "Consultation" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "recordedById" TEXT NOT NULL,
    "symptoms" VARCHAR(2000) NOT NULL,
    "diagnosis" VARCHAR(1000) NOT NULL,
    "notes" VARCHAR(4000) NOT NULL,
    "advice" VARCHAR(2000) NOT NULL,
    "completedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Consultation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrescriptionItem" (
    "id" TEXT NOT NULL,
    "consultationId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "medicine" VARCHAR(150) NOT NULL,
    "dose" VARCHAR(100) NOT NULL,
    "frequency" VARCHAR(100) NOT NULL,
    "duration" VARCHAR(100) NOT NULL,

    CONSTRAINT "PrescriptionItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Consultation_appointmentId_key" ON "Consultation"("appointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "PrescriptionItem_consultationId_position_key" ON "PrescriptionItem"("consultationId", "position");

-- AddForeignKey
ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrescriptionItem" ADD CONSTRAINT "PrescriptionItem_consultationId_fkey" FOREIGN KEY ("consultationId") REFERENCES "Consultation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_required_fields"
  CHECK (trim(symptoms) <> '' AND trim(diagnosis) <> '' AND trim(notes) <> '' AND trim(advice) <> '');
ALTER TABLE "PrescriptionItem" ADD CONSTRAINT "PrescriptionItem_complete_row"
  CHECK (position >= 0 AND trim(medicine) <> '' AND trim(dose) <> '' AND trim(frequency) <> '' AND trim(duration) <> '');
