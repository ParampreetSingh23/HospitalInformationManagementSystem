-- CreateEnum
CREATE TYPE "ChargeCategory" AS ENUM ('CONSULTATION', 'ROOM_BED', 'PROCEDURE', 'LAB', 'PHARMACY', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentMode" AS ENUM ('CASH', 'CARD', 'UPI', 'BANK_TRANSFER');

-- CreateTable
CREATE TABLE "Rate" (
    "id" TEXT NOT NULL,
    "category" "ChargeCategory" NOT NULL,
    "description" VARCHAR(120) NOT NULL,
    "unitPaise" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillItem" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "rateId" TEXT NOT NULL,
    "category" "ChargeCategory" NOT NULL,
    "description" VARCHAR(120) NOT NULL,
    "unitPaise" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "requestId" UUID NOT NULL,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "mode" "PaymentMode" NOT NULL,
    "reference" VARCHAR(100),
    "requestId" UUID NOT NULL,
    "recordedById" TEXT NOT NULL,
    "paidAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Rate_category_description_key" ON "Rate"("category", "description");

-- CreateIndex
CREATE UNIQUE INDEX "BillItem_billId_requestId_key" ON "BillItem"("billId", "requestId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_billId_requestId_key" ON "Payment"("billId", "requestId");

-- AddForeignKey
ALTER TABLE "BillItem" ADD CONSTRAINT "BillItem_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillItem" ADD CONSTRAINT "BillItem_rateId_fkey" FOREIGN KEY ("rateId") REFERENCES "Rate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillItem" ADD CONSTRAINT "BillItem_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Rate" ADD CONSTRAINT "Rate_valid_price" CHECK ("unitPaise" BETWEEN 1 AND 2000000000);
ALTER TABLE "BillItem" ADD CONSTRAINT "BillItem_valid_charge" CHECK (
  quantity BETWEEN 1 AND 1000 AND "unitPaise" > 0 AND "unitPaise"::bigint * quantity <= 2000000000
);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_valid_amount" CHECK ("amountPaise" BETWEEN 1 AND 2000000000);

-- Sum each ledger independently so multiple payments never multiply charge lines.
CREATE VIEW "BillSummary" AS
SELECT "billId", "totalPaise" AS "subtotalPaise", "totalPaise", "paidPaise",
       "totalPaise" - "paidPaise" AS "balancePaise",
       CASE WHEN "totalPaise" = 0 THEN 'NO_CHARGES'
            WHEN "paidPaise" = 0 THEN 'UNPAID'
            WHEN "paidPaise" = "totalPaise" THEN 'PAID'
            ELSE 'PARTIALLY_PAID' END AS status
FROM (
  SELECT b.id AS "billId", COALESCE(i.total, 0)::integer AS "totalPaise",
         COALESCE(p.paid, 0)::integer AS "paidPaise"
  FROM "Bill" b
  LEFT JOIN (SELECT "billId", SUM(quantity * "unitPaise") AS total FROM "BillItem" GROUP BY "billId") i ON i."billId" = b.id
  LEFT JOIN (SELECT "billId", SUM("amountPaise") AS paid FROM "Payment" GROUP BY "billId") p ON p."billId" = b.id
) totals;
