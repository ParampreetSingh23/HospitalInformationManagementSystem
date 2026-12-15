import type { Prisma } from "../src/generated/prisma/client";
import { dateIST, dayStart } from "../src/features/scheduling/model";

const directory = [
  [
    "demo-general-medicine",
    "Dr. Meera Rao",
    "General Medicine",
    "Internal Medicine",
    0,
    1440,
  ],
  ["demo-cardiology", "Dr. Arjun Sen", "Cardiology", "Cardiology", 540, 1020],
  [
    "demo-paediatrics",
    "Dr. Leena Shah",
    "Paediatrics",
    "General Paediatrics",
    480,
    960,
  ],
  [
    "demo-orthopaedics",
    "Dr. Neel Rao",
    "Orthopaedics",
    "Orthopaedics",
    600,
    1140,
  ],
] as const;

export async function seedSchedule(tx: Prisma.TransactionClient) {
  for (const [
    id,
    name,
    department,
    speciality,
    startMinute,
    endMinute,
  ] of directory) {
    const doctor = await tx.doctor.upsert({
      where: { id },
      create: { id, name, department, speciality },
      update: {},
      select: { _count: { select: { availability: true } } },
    });
    if (doctor._count.availability === 0)
      await tx.availability.createMany({
        data: Array.from(
          { length: id === "demo-general-medicine" ? 7 : 6 },
          (_, i) => ({
            doctorId: id,
            weekday: (i + 1) % 7,
            startMinute,
            endMinute,
          }),
        ),
      });
  }
  const today = dateIST(new Date());
  const start = dayStart(today);
  const samples = [
    [0, 2, 540, "CHECKED_IN", "Routine review"],
    [1, 4, 630, "CONFIRMED", "Follow-up appointment"],
    [2, 3, 690, "BOOKED", "Routine check-up"],
    [0, 5, 900, "BOOKED", "General consultation"],
    [3, 6, 1020, "CONFIRMED", "Follow-up appointment"],
  ] as const;
  for (const [index, patient, minutes, status, reason] of samples) {
    if (index !== 0 && new Date(today).getUTCDay() === 0) continue;
    const [doctorId, , department] = directory[index];
    const id = "demo-visit-" + patient;
    // Existing demo visits keep their original date and any staff changes.
    await tx.appointment.createMany({
      skipDuplicates: true,
      data: [
        {
          id,
          doctorId,
          department,
          patientId: "demo-patient-" + patient,
          status,
          reason,
          startsAt: new Date(start.getTime() + minutes * 60000),
        },
      ],
    });
  }
}
