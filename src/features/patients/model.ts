import { z } from "zod";

export const genderLabels = {
  FEMALE: "Female",
  MALE: "Male",
  OTHER: "Other",
  UNDISCLOSED: "Prefer not to say",
} as const;

export function todayIST() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function ageOn(birth: string, today: string) {
  return (
    Number(today.slice(0, 4)) -
    Number(birth.slice(0, 4)) -
    Number(today.slice(5) < birth.slice(5))
  );
}
export function displayDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
const name = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(120)
  .regex(/\p{L}/u, "Include at least one letter.");
const phone = z
  .string()
  .trim()
  .max(40)
  .transform((value) => value.replace(/[\s()-]/g, ""))
  .pipe(
    z
      .string()
      .regex(
        /^\+?\d{7,15}$/,
        "Enter 7 to 15 digits with an optional country code.",
      ),
  );
const gender = z.enum(["FEMALE", "MALE", "OTHER", "UNDISCLOSED"], {
  error: "Select a gender.",
});
export const patientSchema = z.strictObject({
  fullName: name,
  dateOfBirth: z.iso
    .date("Enter a valid date of birth.")
    .refine(
      (date) => date >= "1900-01-01" && date <= todayIST(),
      "Use a date from 1900 through today.",
    ),
  gender,
  phone,
  address: z.string().trim().min(1, "Enter an address.").max(500),
  emergencyName: name,
  emergencyPhone: phone,
});
export const patientChanges = patientSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0);
export const patientQuery = z.object({
  q: z.string().trim().max(120).default(""),
  gender: gender.optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type PatientInput = z.infer<typeof patientSchema>;
export type PatientProfile = PatientInput & {
  id: string;
  uhid: string;
  createdAt: string;
  updatedAt: string;
};
export type PatientRow = Pick<
  PatientProfile,
  "id" | "uhid" | "fullName" | "dateOfBirth" | "gender" | "phone" | "createdAt"
>;
export type PatientList = {
  data: PatientRow[];
  meta: { page: number; pageSize: number; total: number };
};
