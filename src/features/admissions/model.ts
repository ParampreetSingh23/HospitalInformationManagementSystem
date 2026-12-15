import { z } from "zod";
import { displayDate } from "@/features/patients/model";
import { visitTime } from "@/features/scheduling/model";

export const bedLabels = {
  AVAILABLE: "Available",
  OCCUPIED: "Occupied",
  CLEANING: "Cleaning",
  MAINTENANCE: "Maintenance",
};
export const admissionLabels = {
  ADMITTED: "Admitted",
  DISCHARGE_PENDING: "Discharge pending",
  DISCHARGED: "Discharged",
};
export type BedStatus = keyof typeof bedLabels;
export type StayStatus = keyof typeof admissionLabels;
export const operational = ["AVAILABLE", "CLEANING", "MAINTENANCE"] as const;
export type Ward = {
  id: string;
  name: string;
  rooms: { id: string; number: string }[];
};
export type Bed = {
  id: string;
  number: string;
  type: string;
  status: BedStatus;
  room: { id: string; number: string; ward: { id: string; name: string } };
};
export type BedRow = Bed & { admissions: { id: string; number: number }[] };
export type Stay = {
  discharge?: { finalizedAt: string | null } | null;
  id: string;
  number: number;
  status: StayStatus;
  reason: string;
  admittedAt: string;
  department: string;
  patient: { id: string; fullName: string; uhid: string };
  doctor: { id: string; name: string };
  bed: Bed;
  bill?: { id: string; number: number; closedAt: string | null } | null;
  consultation?: { appointmentId: string } | null;
};
export type StayList = {
  data: Stay[];
  meta: { page: number; pageSize: number; total: number };
};
const label = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .refine((s) => !s.includes("\u0000"));
const id = label(100);
const locationNumber = label(24).toUpperCase();
export const wardSchema = z.strictObject({
  name: label(80),
  rooms: z
    .array(locationNumber)
    .min(1)
    .max(50)
    .refine(
      (rooms) => new Set(rooms).size === rooms.length,
      "Use unique room numbers.",
    ),
});
export const bedSchema = z.strictObject({
  roomId: id,
  number: locationNumber,
  type: label(60),
});
export const changeBed = z.strictObject({ status: z.enum(operational) });
export const bedFilters = z.object({
  wardId: id.optional(),
  status: z
    .enum(["AVAILABLE", "CLEANING", "MAINTENANCE", "OCCUPIED"])
    .optional(),
});
export const admissionSchema = z.strictObject({
  patientId: id,
  doctorId: id,
  department: label(100),
  bedId: id,
  consultationId: id.optional(),
  reason: label(500),
  admittedAt: z.iso
    .datetime({ offset: true })
    .refine(
      (s) => Date.parse(s) <= Date.now() && s.slice(0, 4) >= "1900",
      "Choose an admission time that is not in the future.",
    ),
});
export const stayFilters = z.object({
  patientId: id.optional(),
  wardId: id.optional(),
  q: z.string().trim().max(120).optional(),
  status: z
    .enum(["CURRENT", "ALL", "ADMITTED", "DISCHARGE_PENDING", "DISCHARGED"])
    .optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
});
export function bedLocation(bed: Bed) {
  return (
    bed.room.ward.name + " · Room " + bed.room.number + " · Bed " + bed.number
  );
}
export function stayTime(value: string) {
  return displayDate(value) + " · " + visitTime(value) + " IST";
}
export function localMinute(date: Date) {
  return new Date(date.getTime() + 330 * 60000).toISOString().slice(0, 16);
}
