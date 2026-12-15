import { z } from "zod";

export const categoryNames = {
  CONSULTATION: "Consultation",
  ROOM_BED: "Room / bed",
  PROCEDURE: "Procedure",
  LAB: "Lab",
  PHARMACY: "Pharmacy",
  OTHER: "Other",
};
export const modeNames = {
  CASH: "Cash",
  CARD: "Card",
  UPI: "UPI",
  BANK_TRANSFER: "Bank transfer",
};
export const statusNames = {
  NO_CHARGES: "No charges",
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
};
export type PaymentStatus = keyof typeof statusNames;
export const maxPaise = 2000000000;
const positive = z.int().min(1).max(maxPaise);
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((v) => !v.includes("\0"));
export const rateInput = z.strictObject({
  description: text(120),
  category: z.enum([
    "CONSULTATION",
    "ROOM_BED",
    "PROCEDURE",
    "LAB",
    "PHARMACY",
    "OTHER",
  ]),
  unitPaise: positive,
});
export const rateChange = z
  .strictObject({
    unitPaise: positive.optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => v.unitPaise !== undefined || v.active !== undefined);
export const itemInput = z.strictObject({
  requestId: z.uuid(),
  rateId: text(100),
  quantity: z.int().min(1).max(1000),
  expectedUnitPaise: positive.optional(),
});
export const paymentInput = z.strictObject({
  requestId: z.uuid(),
  amountPaise: positive,
  mode: z.enum(["CASH", "CARD", "UPI", "BANK_TRANSFER"]),
  reference: text(100).optional(),
});
export const filters = z.object({
  q: z
    .string()
    .trim()
    .max(120)
    .refine((v) => !v.includes("\0"))
    .optional(),
  patientId: text(100).optional(),
  status: z
    .enum(["NO_CHARGES", "UNPAID", "PARTIALLY_PAID", "PAID", "OUTSTANDING"])
    .optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
});
export type Rate = z.infer<typeof rateInput> & { id: string; active: boolean };
export type ItemInput = z.infer<typeof itemInput>;
export type PaymentInput = z.infer<typeof paymentInput>;
export type Totals = {
  subtotalPaise: number;
  totalPaise: number;
  paidPaise: number;
  balancePaise: number;
  status: PaymentStatus;
};
export type BillRow = Totals & {
  id: string;
  number: number;
  admissionId: string;
  admissionNumber: number;
  patientId: string;
  fullName: string;
  uhid: string;
  createdAt: string;
  closedAt: string | null;
};
export type BillList = {
  data: BillRow[];
  meta: { total: number; page: number; pageSize: number };
};
type Entry = { id: string; recordedBy: { name: string } };
export type Bill = BillRow & {
  items: (Entry &
    z.infer<typeof rateInput> & { quantity: number; createdAt: string })[];
  payments: (Entry & {
    mode: PaymentInput["mode"];
    reference: string | null;
    amountPaise: number;
    paidAt: string;
  })[];
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});
export function money(paise: number) {
  return inr.format(paise / 100);
}
export function decimal(paise: number) {
  return (paise / 100).toFixed(2);
}
export function parseRupees(value: string) {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const paise =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return paise > 0 && paise <= maxPaise ? paise : null;
}
