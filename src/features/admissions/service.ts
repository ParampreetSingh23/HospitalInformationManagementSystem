import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/lib/access";
import { failure } from "@/lib/access";
import { db } from "@/lib/db";
import { admissionSchema, bedFilters, stayFilters } from "./model";

export const admissionStaff = ["ADMIN", "RECEPTION"] as const;
export const wardFields = {
  id: true,
  name: true,
  rooms: { select: { id: true, number: true }, orderBy: { number: "asc" } },
} as const;
export const bedFields = {
  id: true,
  number: true,
  type: true,
  status: true,
  room: {
    select: {
      id: true,
      number: true,
      ward: { select: { id: true, name: true } },
    },
  },
} as const;
const stayFields = {
  discharge: { select: { finalizedAt: true } },
  id: true,
  number: true,
  reason: true,
  status: true,
  admittedAt: true,
  department: true,
  patient: { select: { id: true, fullName: true, uhid: true } },
  doctor: { select: { id: true, name: true } },
  bed: { select: bedFields },
  consultation: { select: { appointmentId: true } },
} as const;

export function getWards() {
  return db.ward.findMany({ orderBy: { name: "asc" }, select: wardFields });
}
export function getBeds(params: URLSearchParams) {
  const { wardId, status } = bedFilters.parse(Object.fromEntries(params));
  return db.bed.findMany({
    where: { room: { wardId }, status },
    orderBy: [
      { room: { ward: { name: "asc" } } },
      { room: { number: "asc" } },
      { number: "asc" },
    ],
    select: {
      ...bedFields,
      admissions: {
        where: { status: { not: "DISCHARGED" } },
        select: { id: true, number: true },
      },
    },
  });
}
function stayScope(actor: Actor): Prisma.AdmissionWhereInput {
  return actor.role === "DOCTOR" ? { doctorId: actor.doctorId! } : {};
}
export async function getStay(actor: Actor, id: string) {
  return db.admission.findFirst({
    where: { id, ...stayScope(actor) },
    select: {
      ...stayFields,
      bill:
        actor.role === "DOCTOR"
          ? false
          : { select: { id: true, number: true, closedAt: true } },
    },
  });
}
export async function listStays(actor: Actor, params: URLSearchParams) {
  const { status, patientId, wardId, q, page, pageSize } = stayFilters.parse(
    Object.fromEntries(params),
  );
  const filter = status ?? (patientId ? "ALL" : "CURRENT");
  const literal = q?.replace(/[\\%_]/g, "\\$&");
  const where: Prisma.AdmissionWhereInput = {
    ...stayScope(actor),
    patientId,
    status:
      filter === "CURRENT"
        ? { not: "DISCHARGED" }
        : filter === "ALL"
          ? undefined
          : filter,
    bed: wardId ? { room: { wardId } } : undefined,
    patient: literal
      ? {
          OR: [
            { fullName: { contains: literal, mode: "insensitive" } },
            { uhid: { contains: literal, mode: "insensitive" } },
          ],
        }
      : undefined,
  };
  const [total, data] = await db.$transaction(
    [
      db.admission.count({ where }),
      db.admission.findMany({
        where,
        select: stayFields,
        orderBy: [{ admittedAt: "desc" }, { number: "desc" }],
        take: pageSize,
        skip: (page - 1) * pageSize,
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return { data, meta: { total, page, pageSize } };
}
export const bedConflict = () =>
  failure(
    409,
    "BED_UNAVAILABLE",
    "This bed is no longer available. Select another bed.",
  );
const activeConflict = () =>
  failure(
    409,
    "ACTIVE_ADMISSION",
    "This patient already has a current admission.",
  );
export function uniqueConflict(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
export async function admit(payload: unknown) {
  const input = admissionSchema.parse(payload);
  const { patientId, doctorId, consultationId, bedId } = input;
  const admittedAt = new Date(input.admittedAt);
  try {
    return await db.$transaction(async (tx) => {
      // Lock the patient so competing requests for different beds serialize.
      const [patient] = await tx.$queryRaw<
        { dateOfBirth: Date }[]
      >`SELECT "dateOfBirth" FROM "Patient" WHERE id=${patientId} FOR UPDATE`;
      if (!patient)
        return failure(404, "PATIENT_NOT_FOUND", "Patient not found.");
      if (admittedAt.getTime() + 330 * 60000 < patient.dateOfBirth.getTime())
        return failure(422, "INVALID_TIME", "Admission cannot precede birth.");
      if (
        await tx.admission.findFirst({
          where: { patientId, status: { not: "DISCHARGED" } },
          select: { id: true },
        })
      )
        return activeConflict();
      const [doctor] = await tx.$queryRaw<
        { active: boolean; department: string }[]
      >`SELECT active, department FROM "Doctor" WHERE id=${doctorId} FOR SHARE`;
      if (!doctor?.active || doctor.department !== input.department)
        return failure(
          409,
          "DOCTOR_UNAVAILABLE",
          "Select an active doctor in the chosen department.",
        );
      if (consultationId) {
        const source = await tx.consultation.findFirst({
          where: {
            id: consultationId,
            appointment: { patientId, status: "COMPLETED" },
          },
          select: { completedAt: true, admission: { select: { id: true } } },
        });
        if (!source)
          return failure(
            422,
            "INVALID_CONSULTATION",
            "Select a completed consultation for this patient.",
          );
        if (source.admission)
          return failure(
            409,
            "CONSULTATION_USED",
            "This visit already has an admission.",
          );
        if (
          Math.floor(admittedAt.getTime() / 60000) <
          Math.floor(source.completedAt.getTime() / 60000)
        )
          return failure(
            422,
            "INVALID_TIME",
            "Admission cannot precede the consultation.",
          );
      }
      // Do not return an error after the claim. Any subsequent failure must roll it back.
      const claim = await tx.bed.updateMany({
        where: { id: bedId, status: "AVAILABLE" },
        data: { status: "OCCUPIED" },
      });
      if (claim.count !== 1) return bedConflict();
      const data = await tx.admission.create({
        data: { ...input, admittedAt, bill: { create: {} } },
        select: {
          ...stayFields,
          bill: { select: { id: true, number: true, closedAt: true } },
        },
      });
      return Response.json(
        { data },
        {
          status: 201,
          headers: {
            "Cache-Control": "private, no-store",
            Location: "/api/admissions/" + data.id,
          },
        },
      );
    });
  } catch (error) {
    if (uniqueConflict(error))
      return failure(
        409,
        "ADMISSION_CONFLICT",
        "The patient, bed or visit was just assigned. Refresh and try again.",
      );
    throw error;
  }
}
