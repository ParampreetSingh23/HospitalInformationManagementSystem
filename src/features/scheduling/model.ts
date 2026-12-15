import { z } from "zod";

export const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export const statusLabels = {
  BOOKED: "Booked",
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked-in",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
export type VisitStatus = keyof typeof statusLabels;
export type Transition = "CONFIRMED" | "CHECKED_IN" | "CANCELLED";
export const transitions: Record<VisitStatus, Transition[]> = {
  BOOKED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED"],
  CHECKED_IN: [],
  COMPLETED: [],
  CANCELLED: [],
};

const field = z.string().trim().min(1).max(100);
const minutes = z.number().int().min(0).max(1440).multipleOf(30);
const interval = z.strictObject({
  weekday: z.number().int().min(0).max(6),
  startMinute: minutes,
  endMinute: minutes,
});
export const weeklySchema = z
  .array(interval)
  .min(1, "Add availability for at least one day.")
  .max(336)
  .superRefine((ranges, ctx) => {
    const ordered = [...ranges].sort(
      (a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute,
    );
    ordered.forEach(({ weekday, startMinute, endMinute }, i) => {
      const prev = ordered[i - 1];
      if (startMinute >= endMinute)
        ctx.addIssue({
          code: "custom",
          message: weekdays[weekday] + ": end time must follow start time.",
        });
      else if (prev?.weekday === weekday && prev.endMinute > startMinute)
        ctx.addIssue({
          code: "custom",
          message: weekdays[weekday] + ": working hours overlap.",
        });
    });
  });
export const doctorSchema = z.strictObject({
  name: field.regex(/\p{L}/u, "Enter a doctor name."),
  department: field,
  speciality: field,
  active: z.boolean().default(true),
  availability: weeklySchema,
});
export const doctorPatch = doctorSchema
  .partial()
  .extend({ active: z.boolean().optional() })
  .refine((data) => Object.keys(data).length > 0);
export const serviceDate = z.iso
  .date()
  .refine((s) => s >= "1900-01-01" && s < "9999-12-31");
export const bookingSchema = z.strictObject({
  doctorId: field,
  patientId: field,
  department: field,
  startsAt: z.iso
    .datetime({ offset: true })
    .refine(
      (v) => Number.isFinite(Date.parse(v)) && Date.parse(v) % 1800000 === 0,
      "Choose a half-hour time slot.",
    ),
  reason: z.string().trim().min(1, "Enter the reason for the visit.").max(500),
});
export type Hours = z.infer<typeof interval>;
export type DoctorInput = z.infer<typeof doctorSchema>;
export type DoctorProfile = DoctorInput & { id: string };
export type Visit = {
  id: string;
  status: VisitStatus;
  startsAt: string;
  department: string;
  reason: string;
  patient: { id: string; fullName: string; uhid: string };
  doctor: { id: string; name: string };
};
export type Visits = {
  data: Visit[];
  meta: { total: number; page: number; pageSize: number };
};

// All hospital dates use IST, including when the reviewer is in another time zone.
export function dayStart(date: string) {
  return new Date(date + "T00:00:00+05:30");
}
export function dateIST(instant: string | Date) {
  return new Date(new Date(instant).getTime() + 330 * 60000)
    .toISOString()
    .slice(0, 10);
}
export function shiftDay(date: string, days: number) {
  return dateIST(new Date(dayStart(date).getTime() + days * 86400000));
}
export function clockTime(minute: number) {
  return (
    String(Math.floor(minute / 60)).padStart(2, "0") +
    ":" +
    String(minute % 60).padStart(2, "0")
  );
}
export function visitTime(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}
export function hoursForDate(hours: Hours[], date: string) {
  const weekday = new Date(date).getUTCDay();
  const start = dayStart(date).getTime();
  const slots: Date[] = [];
  for (const entry of hours) {
    if (entry.weekday !== weekday) continue;
    for (let i = entry.startMinute; i < entry.endMinute; i += 30)
      slots.push(new Date(start + i * 60000));
  }
  return slots.sort((a, b) => a.getTime() - b.getTime());
}
