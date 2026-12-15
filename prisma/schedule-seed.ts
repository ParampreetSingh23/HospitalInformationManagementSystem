import type { Prisma } from "../src/generated/prisma/client";
import { dateIST, dayStart, shiftDay } from "../src/features/scheduling/model";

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
  // A historical example leaves the checked-in visit available for reviewers.
  const author = await tx.user.findUniqueOrThrow({
    where: { doctorId: "demo-general-medicine" },
    select: { id: true },
  });
  const startsAt = new Date(shiftDay(today, -1) + "T10:00:00+05:30");
  await tx.appointment.upsert({
    where: { id: "demo-completed-visit" },
    update: {},
    create: {
      id: "demo-completed-visit",
      patientId: "demo-patient-5",
      doctorId: "demo-general-medicine",
      department: "General Medicine",
      startsAt,
      status: "COMPLETED",
      reason: "Review of a fictional case",
      createdAt: new Date(startsAt.getTime() - 3600000),
      consultation: {
        create: {
          recordedById: author.id,
          completedAt: new Date(startsAt.getTime() + 1200000),
          symptoms: "Intermittent tiredness reported during the demo visit.",
          diagnosis: "Fatigue (fictional example)",
          notes:
            "Reviewed the symptom timeline and sample history with the patient.",
          advice:
            "Return for the scheduled review. This record is for demonstration only.",
          prescription: {
            create: [
              {
                position: 0,
                medicine: "Sample tablet A",
                dose: "Demo dose",
                frequency: "Demo schedule",
                duration: "Sample course",
              },
            ],
          },
        },
      },
    },
  });
}
