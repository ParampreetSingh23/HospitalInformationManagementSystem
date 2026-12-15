import { jsonBody, privateRoute, failure } from "@/lib/access";
import { db } from "@/lib/db";
import { doctorPatch } from "@/features/scheduling/model";
import {
  doctorFields,
  getDoctor,
  missingDoctor,
} from "@/features/scheduling/service";

export const GET = privateRoute<{ id: string }>(
  async (actor, _, { id }) => (await getDoctor(actor, id)) ?? missingDoctor(),
);

export const PATCH = privateRoute<{ id: string }>(
  async (_, request, { id }) => {
    const { availability, ...input } = doctorPatch.parse(
      await jsonBody(request),
    );
    return db.$transaction(async (tx) => {
      // Coordinate a schedule change with bookings that are checking availability.
      const found = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM "Doctor" WHERE id=${id} FOR UPDATE`;
      if (!found.length) return missingDoctor();
      if (
        input.active === false &&
        (await tx.admission.findFirst({
          where: { doctorId: id, status: { not: "DISCHARGED" } },
          select: { id: true },
        }))
      )
        return failure(
          409,
          "ACTIVE_ADMISSION",
          "This doctor has current inpatients.",
        );
      if (
        input.active === false &&
        (await tx.appointment.findFirst({
          where: {
            doctorId: id,
            status: { in: ["BOOKED", "CONFIRMED", "CHECKED_IN"] },
          },
          select: { id: true },
        }))
      )
        return failure(
          409,
          "OPEN_VISITS",
          "Complete or cancel open appointments before deactivating this doctor.",
        );
      if (availability)
        await tx.availability.deleteMany({ where: { doctorId: id } });
      return tx.doctor.update({
        where: { id },
        data: {
          ...input,
          ...(availability && { availability: { create: availability } }),
        },
        select: doctorFields,
      });
    });
  },
  ["ADMIN"],
);
