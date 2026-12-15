CREATE SEQUENCE patient_uhid_seq START WITH 100001;
-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('FEMALE', 'MALE', 'OTHER', 'UNDISCLOSED');

-- CreateTable
CREATE TABLE "Patient" (
    "id" TEXT NOT NULL,
    "uhid" TEXT NOT NULL DEFAULT ('H-'::text || nextval('patient_uhid_seq'::regclass)),
    "fullName" VARCHAR(120) NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "gender" "Gender" NOT NULL,
    "phone" VARCHAR(16) NOT NULL,
    "address" VARCHAR(500) NOT NULL,
    "emergencyName" VARCHAR(120) NOT NULL,
    "emergencyPhone" VARCHAR(16) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Patient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Patient_uhid_key" ON "Patient"("uhid");

-- CreateIndex
CREATE INDEX "Patient_fullName_idx" ON "Patient"("fullName");

-- CreateIndex
CREATE INDEX "Patient_phone_idx" ON "Patient"("phone");

-- CreateIndex
CREATE INDEX "Patient_createdAt_id_idx" ON "Patient"("createdAt", "id");

ALTER SEQUENCE patient_uhid_seq OWNED BY "Patient"."uhid";

ALTER TABLE "Patient" ADD CONSTRAINT "Patient_phone_check"
  CHECK ("phone" ~ '^[+]?[0-9]{7,15}$' AND "emergencyPhone" ~ '^[+]?[0-9]{7,15}$');
ALTER TABLE "Patient" ADD CONSTRAINT "Patient_identification_check"
  CHECK (trim("fullName") <> '' AND trim("emergencyName") <> '' AND trim("address") <> '');
