import { jsonBody, privateRoute, failure } from "@/lib/access";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import {
  bookingSchema,
  dateIST,
  hoursForDate,
} from "@/features/scheduling/model";
import {
  listVisits,
  visitFields,
  doctorFields,
  missingDoctor,
  schedulers,
} from "@/features/scheduling/service";

export const GET = privateRoute(async (actor, request) => {
  const list = await listVisits(actor, new URL(request.url).searchParams);
  return Response.json(list, {
    headers: { "Cache-Control": "private, no-store" },
  });
});

export const POST = privateRoute(async (_, request) => {
  const input = bookingSchema.parse(await jsonBody(request));
  const startsAt = new Date(input.startsAt);
  try {
    return await db.$transaction(async (tx) => {
      // Shared lock allows concurrent bookings but excludes changes to working hours.
      await tx.$queryRaw`SELECT id FROM "Doctor" WHERE id=${input.doctorId} FOR SHARE`;
      const doctor = await tx.doctor.findUnique({
        where: { id: input.doctorId },
        select: doctorFields,
      });
      if (!doctor) return missingDoctor();
      if (!doctor.active || doctor.department !== input.department)
        return failure(
          409,
          "DOCTOR_UNAVAILABLE",
          "Doctor or department changed. Refresh and choose again.",
        );
      if (
        startsAt.getTime() <= Date.now() ||
        !hoursForDate(doctor.availability, dateIST(startsAt)).some(
          (time) => time.getTime() === startsAt.getTime(),
        )
      )
        return failure(
          422,
          "INVALID_SLOT",
          "Choose a future time within the doctor's working hours.",
        );
      if (
        !(await tx.patient.findUnique({
          where: { id: input.patientId },
          select: { id: true },
        }))
      )
        return failure(404, "PATIENT_NOT_FOUND", "Patient not found.");
      const data = await tx.appointment.create({
        data: { ...input, startsAt },
        select: visitFields,
      });
      return Response.json(
        { data },
        { status: 201, headers: { "Cache-Control": "private, no-store" } },
      );
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      return failure(
        409,
        "SLOT_TAKEN",
        "This time was just booked. Choose another available slot.",
      );
    throw error;
  }
}, schedulers);
