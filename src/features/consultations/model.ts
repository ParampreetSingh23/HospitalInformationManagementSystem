import { z } from "zod";

export const clinicalFields = {
  symptoms: { label: "Symptoms", limit: 2000 },
  diagnosis: { label: "Diagnosis", limit: 1000 },
  notes: { label: "Visit notes", limit: 4000 },
  advice: { label: "Advice", limit: 2000 },
} as const;
export const medicineFields = {
  medicine: { label: "Medicine", limit: 150 },
  dose: { label: "Dose", limit: 100 },
  frequency: { label: "Frequency", limit: 100 },
  duration: { label: "Duration", limit: 100 },
} as const;
export const maxItems = 30;
function required({ label, limit }: { label: string; limit: number }) {
  return z
    .string()
    .trim()
    .min(1, "Enter " + label.toLowerCase() + ".")
    .max(limit, "Use at most " + limit + " characters.")
    .refine(
      (text) => !text.includes("\u0000"),
      "Remove unsupported characters.",
    );
}
const prescriptionRow = z.strictObject({
  medicine: required(medicineFields.medicine),
  dose: required(medicineFields.dose),
  frequency: required(medicineFields.frequency),
  duration: required(medicineFields.duration),
});
export const consultationSchema = z.strictObject({
  symptoms: required(clinicalFields.symptoms),
  diagnosis: required(clinicalFields.diagnosis),
  notes: required(clinicalFields.notes),
  advice: required(clinicalFields.advice),
  prescription: z.array(prescriptionRow).max(maxItems).default([]),
});
export type ConsultationInput = z.output<typeof consultationSchema>;
export type ConsultationRecord = ConsultationInput & {
  id: string;
  appointmentId: string;
  recordedBy: { name: string };
  completedAt: string;
};
