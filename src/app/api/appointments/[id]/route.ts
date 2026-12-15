import { z } from "zod";
import { privateRoute, jsonBody, failure } from "@/lib/access";
import { db } from "@/lib/db";
import { dateIST, transitions } from "@/features/scheduling/model";
import {
  missingVisit,
  schedulers,
  visitFields,
  visitScope,
} from "@/features/scheduling/service";

export const GET = privateRoute<{ id: string }>(async (actor, _, { id }) => {
  const row = await db.appointment.findFirst({
    where: { id, ...visitScope(actor) },
    select: { ...visitFields, consultation: { select: { id: true } } },
  });
  if (!row) return missingVisit();
  const { consultation, ...visit } = row;
  // Admission staff only need identifiers from the completed visit.
  if (actor.role === "DOCTOR" || !consultation || visit.status !== "COMPLETED")
    return visit;
  return {
    ...visit,
    admissionSource: {
      consultationId: consultation.id,
      patientId: visit.patient.id,
      doctorId: visit.doctor.id,
      department: visit.department,
    },
  };
});

const requestChange = z.strictObject({
  status: z.enum(["CONFIRMED", "CHECKED_IN", "CANCELLED"]),
});
export const PATCH = privateRoute<{ id: string }>(
  async (_, request, { id }) => {
    const { status } = requestChange.parse(await jsonBody(request));
    const previous = await db.appointment.findUnique({
      where: { id },
      select: { status: true, startsAt: true },
    });
    if (!previous) return missingVisit();
    if (!transitions[previous.status].includes(status))
      return failure(
        409,
        "INVALID_TRANSITION",
        "This action is unavailable for the current status.",
      );
    if (
      status === "CHECKED_IN" &&
      dateIST(previous.startsAt) !== dateIST(new Date())
    )
      return failure(
        409,
        "CHECK_IN_DATE",
        "Patients can check in on their appointment date in IST.",
      );
    // Compare and swap prevents simultaneous staff actions from overwriting one another.
    const [saved] = await db.appointment.updateManyAndReturn({
      where: { id, status: previous.status },
      data: { status },
      select: visitFields,
    });
    return (
      saved ??
      failure(
        409,
        "VISIT_CHANGED",
        "Appointment changed. Check the latest status.",
      )
    );
  },
  schedulers,
);
