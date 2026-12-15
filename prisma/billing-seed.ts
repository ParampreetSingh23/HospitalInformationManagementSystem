import type { Prisma } from "../src/generated/prisma/client";

const rates = [
  ["standard", "ROOM_BED", "Standard bed · per day", 120000],
  ["private", "ROOM_BED", "Private room · per day", 250000],
  ["monitored", "ROOM_BED", "Monitored bed · per day", 200000],
  ["consultation", "CONSULTATION", "Doctor consultation", 60000],
  ["procedure", "PROCEDURE", "Dressing service", 35000],
  ["lab", "LAB", "Lab panel", 45000],
  ["pharmacy", "PHARMACY", "Pharmacy supplies", 27550],
  ["other", "OTHER", "Registration fee", 10000],
] as const;

export async function seedBilling(tx: Prisma.TransactionClient) {
  for (const [key, category, description, unitPaise] of rates) {
    const id = "rate-" + key;
    await tx.rate.upsert({
      where: { id },
      create: { id, category, description, unitPaise },
      update: {},
    });
  }
  const { id: recordedById } = await tx.user.findUniqueOrThrow({
    where: { email: "reception@hims.test" },
    select: { id: true },
  });
  for (const n of [6, 7]) {
    const bill = await tx.bill.findUnique({
      where: { admissionId: "demo-admission-" + n },
      select: {
        id: true,
        closedAt: true,
        _count: { select: { items: true, payments: true } },
      },
    });
    if (!bill || bill.closedAt || bill._count.items || bill._count.payments)
      continue;
    const billId = bill.id;
    for (const index of [n === 6 ? 1 : 0, 3]) {
      const [key, category, description, unitPaise] = rates[index];
      await tx.billItem.create({
        data: {
          billId,
          rateId: "rate-" + key,
          category,
          description,
          unitPaise,
          quantity: index === 0 ? 2 : 1,
          requestId: crypto.randomUUID(),
          recordedById,
        },
      });
    }
    if (n === 7)
      await tx.payment.create({
        data: {
          billId,
          amountPaise: 100000,
          mode: "CASH",
          reference: "Demo receipt",
          recordedById,
          requestId: crypto.randomUUID(),
        },
      });
  }
}
