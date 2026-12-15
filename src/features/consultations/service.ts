import "server-only";
import type { Actor } from "@/lib/access";
import { db } from "@/lib/db";
import { visitFields, visitScope } from "@/features/scheduling/service";
import type { ConsultationInput, ConsultationRecord } from "./model";

export const clinicians = ["ADMIN", "DOCTOR"] as const;
export function canConsult(actor: Actor) {
  return (
    actor.role === "ADMIN" || (actor.role === "DOCTOR" && !!actor.doctorId)
  );
}
const recordFields = {
  id: true,
  appointmentId: true,
  symptoms: true,
  diagnosis: true,
  notes: true,
  advice: true,
  completedAt: true,
  recordedBy: { select: { name: true } },
  prescription: {
    orderBy: { position: "asc" },
    select: { medicine: true, dose: true, frequency: true, duration: true },
  },
} as const;
function serialize(
  record: Omit<ConsultationRecord, "completedAt"> & { completedAt: Date },
): ConsultationRecord {
  return { ...record, completedAt: record.completedAt.toISOString() };
}
export async function consultationFor(actor: Actor, id: string) {
  if (!canConsult(actor)) return null;
  const row = await db.appointment.findFirst({
    where: {
      AND: [
        { id, status: { in: ["CHECKED_IN", "COMPLETED"] } },
        visitScope(actor),
      ],
    },
    select: { ...visitFields, consultation: { select: recordFields } },
  });
  if (!row) return null;
  const { consultation, ...visit } = row;
  return {
    visit: { ...visit, startsAt: row.startsAt.toISOString() },
    record: consultation ? serialize(consultation) : null,
  };
}

export async function completeConsultation(
  actor: Actor,
  id: string,
  input: ConsultationInput,
) {
  if (!canConsult(actor)) return { outcome: "missing" } as const;
  const { prescription, ...fields } = input;
  return db.$transaction(async (tx) => {
    // A conditional update locks the row. A second submission waits for the
    // winner, rechecks CHECKED_IN and cannot create another consultation.
    const scope = { id, ...visitScope(actor) };
    const claimed = await tx.appointment.updateMany({
      where: { AND: [scope, { status: "CHECKED_IN" }] },
      data: { status: "COMPLETED" },
    });
    if (!claimed.count) {
      const existing = await tx.appointment.findFirst({
        where: scope,
        select: { status: true },
      });
      if (!existing) return { outcome: "missing" } as const;
      return {
        outcome: existing.status === "COMPLETED" ? "duplicate" : "not-ready",
      } as const;
    }
    const record = await tx.consultation.create({
      data: {
        ...fields,
        appointmentId: id,
        recordedById: actor.id,
        prescription: {
          create: prescription.map((item, position) => ({ ...item, position })),
        },
      },
      select: recordFields,
    });
    return { outcome: "saved", record: serialize(record) } as const;
  });
}
