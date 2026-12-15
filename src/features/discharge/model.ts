import { z } from "zod";
import type { Stay } from "@/features/admissions/model";
export const notes = [
  ["diagnosis", "Diagnosis", 500, 2],
  ["summary", "Discharge summary", 3000, 4],
  ["advice", "Advice", 1500, 3],
  ["followUp", "Follow-up", 500, 2],
] as const;
function field(label: string, limit: number) {
  return z
    .string()
    .trim()
    .min(1, "Enter " + label.toLowerCase() + ".")
    .max(limit)
    .refine((s) => !s.includes("\0"), "Remove invalid characters.");
}
export const draftSchema = z.strictObject({
  version: z.int().min(0).default(0),
  dischargeAt: z.iso
    .datetime({ offset: true })
    .refine(
      (s) => Date.parse(s) <= Date.now(),
      "Discharge time cannot be in the future.",
    ),
  diagnosis: field("Diagnosis", 500),
  summary: field("Discharge summary", 3000),
  advice: field("Advice", 1500),
  followUp: field("Follow-up", 500),
});
export const finalSchema = z.strictObject({
  version: z.int().positive(),
  totalPaise: z.int().nonnegative(),
});
export type Draft = z.infer<typeof draftSchema>;
export type FinalInput = z.infer<typeof finalSchema>;
export type RecordData = Draft & {
  preparedBy: { name: string };
  updatedAt: string;
  finalizedAt: string | null;
  finalizedBy: { name: string } | null;
};
export type Encounter = Pick<
  Stay,
  "id" | "number" | "status" | "admittedAt" | "patient" | "doctor" | "bed"
> & {
  bill?: { id: string } | null;
  discharge: RecordData | null;
};
