import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { failure, type Actor } from "@/lib/access";
import {
  dateIST,
  dayStart,
  hoursForDate,
  serviceDate,
  statusLabels,
} from "./model";

export const schedulers = ["ADMIN", "RECEPTION"] as const;
export const doctorFields = {
  id: true,
  name: true,
  speciality: true,
  department: true,
  active: true,
  availability: {
    select: { weekday: true, startMinute: true, endMinute: true },
    orderBy: [{ weekday: "asc" as const }, { startMinute: "asc" as const }],
  },
} satisfies Prisma.DoctorSelect;
export const visitFields = {
  id: true,
  department: true,
  reason: true,
  status: true,
  startsAt: true,
  patient: { select: { id: true, fullName: true, uhid: true } },
  doctor: { select: { id: true, name: true } },
} as const;
export const missingDoctor = () =>
  failure(404, "DOCTOR_NOT_FOUND", "Doctor not found.");
export const missingVisit = () =>
  failure(404, "APPOINTMENT_NOT_FOUND", "Appointment not found.");

export function doctorScope(actor: Actor): Prisma.DoctorWhereInput {
  return actor.role === "DOCTOR" ? { id: actor.doctorId! } : {};
}
export function visitScope(actor: Actor): Prisma.AppointmentWhereInput {
  return actor.role === "DOCTOR"
    ? { doctorId: actor.doctorId!, status: { not: "CANCELLED" } }
    : {};
}
export function getDoctor(actor: Actor, id: string) {
  return db.doctor.findFirst({
    where: { AND: [doctorScope(actor), { id }] },
    select: doctorFields,
  });
}
export function getDoctors(actor: Actor, department?: string) {
  return db.doctor.findMany({
    where: { ...doctorScope(actor), department },
    select: doctorFields,
    orderBy: [{ active: "desc" }, { department: "asc" }, { name: "asc" }],
  });
}
export function dayRange(date: string) {
  const gte = dayStart(date);
  return { gte, lt: new Date(gte.getTime() + 86400000) };
}
export async function availableSlots(actor: Actor, id: string, date: string) {
  const doctor = await getDoctor(actor, id);
  if (!doctor) return missingDoctor();
  if (!doctor.active) return [];
  const taken = await db.appointment.findMany({
    where: {
      doctorId: id,
      startsAt: dayRange(date),
      status: { not: "CANCELLED" },
    },
    select: { startsAt: true },
  });
  const busy = new Set(taken.map((s) => s.startsAt.getTime()));
  const now = Date.now();
  return hoursForDate(doctor.availability, date).filter(
    (s) => s.getTime() > now && !busy.has(s.getTime()),
  );
}

const listFilters = z.object({
  date: serviceDate.optional(),
  doctorId: z.string().min(1).max(100).optional(),
  patientId: z.string().min(1).max(100).optional(),
  q: z.string().trim().max(120).optional(),
  status: z
    .enum([
      "NON_CANCELLED",
      ...(Object.keys(statusLabels) as (keyof typeof statusLabels)[]),
    ])
    .optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
});
export async function listVisits(actor: Actor, params: URLSearchParams) {
  const { date, doctorId, patientId, q, status, page, pageSize } =
    listFilters.parse(Object.fromEntries(params));
  const day = date ?? (patientId ? undefined : dateIST(new Date()));
  const literal = q?.replace(/[\\%_]/g, "\\$&");
  const where: Prisma.AppointmentWhereInput = {
    AND: [
      visitScope(actor),
      {
        doctorId,
        patientId,
        status: status === "NON_CANCELLED" ? { not: "CANCELLED" } : status,
        startsAt: day ? dayRange(day) : undefined,
        patient: literal
          ? {
              OR: [
                { fullName: { contains: literal, mode: "insensitive" } },
                { uhid: { contains: literal, mode: "insensitive" } },
              ],
            }
          : undefined,
      },
    ],
  };
  const [total, data] = await db.$transaction(
    [
      db.appointment.count({ where }),
      db.appointment.findMany({
        where,
        select: visitFields,
        orderBy: [{ startsAt: patientId ? "desc" : "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return { data, meta: { total, page, pageSize } };
}
