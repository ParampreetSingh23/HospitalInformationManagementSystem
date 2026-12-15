import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { failure, type Actor } from "@/lib/access";
import { db } from "@/lib/db";
import { bedFields } from "@/features/admissions/service";
import { billTotals } from "@/features/billing/service";
import type { Draft, FinalInput } from "./model";

export const clinicalStaff = ["ADMIN", "DOCTOR"] as const;
const name = { select: { name: true } } as const;
const recordFields = {
  dischargeAt: true,
  diagnosis: true,
  summary: true,
  advice: true,
  followUp: true,
  version: true,
  preparedBy: name,
  updatedAt: true,
  finalizedAt: true,
  finalizedBy: name,
} as const;
export function readDischarge(actor: Actor, id: string) {
  if (actor.role === "RECEPTION") return null;
  return db.admission.findFirst({
    where: {
      id,
      ...(actor.role === "DOCTOR" ? { doctorId: actor.doctorId! } : {}),
    },
    select: {
      id: true,
      number: true,
      status: true,
      admittedAt: true,
      patient: { select: { id: true, fullName: true, uhid: true } },
      doctor: { select: { id: true, name: true } },
      bed: { select: bedFields },
      bill: actor.role === "ADMIN" ? { select: { id: true } } : false,
      discharge: { select: recordFields },
    },
  });
}
export const missing = () =>
  failure(404, "ADMISSION_NOT_FOUND", "Admission not found.");
const closed = () =>
  failure(
    409,
    "STAY_CLOSED",
    "Discharge is already final. This stay is read-only.",
  );
const changed = () =>
  failure(
    409,
    "DRAFT_CHANGED",
    "The discharge draft has changed. Reload and review the latest version.",
  );
const invalidTime = () =>
  failure(
    422,
    "INVALID_TIME",
    "Choose a discharge time between admission and now.",
  );

type Tx = Prisma.TransactionClient;
async function lockStay(tx: Tx, actor: Actor, id: string) {
  const scope =
    actor.role === "DOCTOR"
      ? Prisma.sql`AND "doctorId"=${actor.doctorId}`
      : Prisma.empty;
  const [stay] = await tx.$queryRaw<
    { admittedAt: Date; status: string; bedId: string }[]
  >`SELECT "admittedAt",status::text,"bedId" FROM "Admission" WHERE id=${id} ${scope} FOR UPDATE`;
  return stay;
}
export function saveDraft(actor: Actor, id: string, input: Draft) {
  return db.$transaction(async (tx) => {
    const stay = await lockStay(tx, actor, id);
    if (!stay) return missing();
    if (stay.status === "DISCHARGED") return closed();
    const { version, ...values } = input;
    const dischargeAt = new Date(values.dischargeAt);
    if (dischargeAt < stay.admittedAt || dischargeAt.getTime() > Date.now())
      return invalidTime();
    const previous = await tx.discharge.findUnique({
      where: { admissionId: id },
      select: { version: true, finalizedAt: true },
    });
    if (previous?.finalizedAt) return closed();
    if ((previous?.version ?? 0) !== version) return changed();
    const data = {
      ...values,
      dischargeAt,
      preparedById: actor.id,
      version: version + 1,
    };
    const record = await tx.discharge.upsert({
      where: { admissionId: id },
      create: { ...data, admissionId: id },
      update: data,
      select: recordFields,
    });
    await tx.admission.update({
      where: { id },
      data: { status: "DISCHARGE_PENDING" },
    });
    return record;
  });
}
export function finalize(actor: Actor, id: string, input: FinalInput) {
  return db.$transaction(
    async (tx) => {
      // Always check the locked stay before touching the bed. A retry may arrive
      // after this same bed has already been allocated to a different patient.
      const stay = await lockStay(tx, actor, id);
      if (!stay) return missing();
      if (stay.status === "DISCHARGED") return closed();
      const draft = await tx.discharge.findUnique({
        where: { admissionId: id },
        select: { dischargeAt: true, version: true, finalizedAt: true },
      });
      if (!draft || stay.status !== "DISCHARGE_PENDING")
        return failure(409, "DRAFT_REQUIRED", "Save a discharge draft first.");
      if (draft.finalizedAt) return closed();
      if (draft.version !== input.version) return changed();
      const [bill] = await tx.$queryRaw<
        { id: string; closedAt: Date | null }[]
      >`SELECT id,"closedAt" FROM "Bill" WHERE "admissionId"=${id} FOR UPDATE`;
      if (!bill || bill.closedAt)
        return failure(
          409,
          "BILL_UNAVAILABLE",
          "This stay requires an open bill.",
        );
      const totals = await billTotals(tx, bill.id);
      if (!totals.totalPaise)
        return failure(
          409,
          "EMPTY_BILL",
          "Add at least one charge before discharge.",
        );
      if (totals.balancePaise !== 0)
        return failure(
          409,
          "BALANCE_DUE",
          "Settle the outstanding balance before discharge.",
        );
      if (totals.totalPaise !== input.totalPaise)
        return failure(
          409,
          "BILL_CHANGED",
          "The bill total changed. Review the latest charges.",
        );
      const now = new Date();
      if (draft.dischargeAt < stay.admittedAt || draft.dischargeAt > now)
        return invalidTime();
      // The partial unique index enforces one current stay per bed. Every
      // operation following this conditional release must succeed or roll back.
      const released = await tx.bed.updateMany({
        where: {
          id: stay.bedId,
          status: "OCCUPIED",
          admissions: { some: { id, status: "DISCHARGE_PENDING" } },
        },
        data: { status: "AVAILABLE" },
      });
      if (!released.count)
        return failure(
          409,
          "BED_CONFLICT",
          "Bed assignment changed. Check the stay before discharge.",
        );
      await tx.bill.update({ where: { id: bill.id }, data: { closedAt: now } });
      await tx.admission.update({
        where: { id },
        data: { status: "DISCHARGED" },
      });
      return tx.discharge.update({
        where: { admissionId: id },
        data: { finalizedAt: now, finalizedById: actor.id },
        select: recordFields,
      });
    },
    { isolationLevel: "ReadCommitted" },
  );
}
