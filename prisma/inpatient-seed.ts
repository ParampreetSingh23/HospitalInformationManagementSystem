import type { Prisma } from "../src/generated/prisma/client";

const wards = [
  ["general", "General ward", ["101", "102"], "Standard", 4],
  ["private", "Private ward", ["201", "202", "203"], "Private", 1],
  ["recovery", "Recovery ward", ["301", "302"], "Monitored", 2],
] as const;

export async function seedInpatients(tx: Prisma.TransactionClient) {
  for (const [key, name, rooms, type, count] of wards) {
    const wardId = "ward-" + key;
    await tx.ward.upsert({
      where: { id: wardId },
      create: { id: wardId, name },
      update: {},
    });
    for (const number of rooms) {
      const roomId = "room-" + number;
      await tx.room.upsert({
        where: { id: roomId },
        create: { id: roomId, number, wardId },
        update: {},
      });
      for (let i = 0; i < count; i++) {
        const label = number + "-" + String.fromCharCode(65 + i);
        const id = "bed-" + label;
        const status =
          label === "101-C"
            ? "CLEANING"
            : label === "302-B"
              ? "MAINTENANCE"
              : "AVAILABLE";
        await tx.bed.upsert({
          where: { id },
          create: { id, roomId, number: label, type, status },
          update: {},
        });
      }
    }
  }
  for (const [patient, bedId, doctorId, department] of [
    [7, "bed-101-A", "demo-general-medicine", "General Medicine"],
    [6, "bed-201-A", "demo-orthopaedics", "Orthopaedics"],
  ] as const) {
    const id = "demo-admission-" + patient;
    const patientId = "demo-patient-" + patient;
    if (
      await tx.admission.findFirst({
        where: { OR: [{ id }, { patientId, status: { not: "DISCHARGED" } }] },
      })
    )
      continue;
    const claimed = await tx.bed.updateMany({
      where: { id: bedId, status: "AVAILABLE" },
      data: { status: "OCCUPIED" },
    });
    if (!claimed.count) continue;
    await tx.admission.create({
      data: {
        id,
        patientId,
        bedId,
        doctorId,
        department,
        admittedAt: new Date(Date.now() - patient * 3600000),
        reason:
          patient === 7 ? "Overnight observation" : "Planned inpatient review",
        bill: { create: {} },
      },
    });
  }
}
