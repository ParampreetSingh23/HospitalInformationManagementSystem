import { privateRoute } from "@/lib/access";
import { billingStaff, getBill, missingBill } from "@/features/billing/service";
export const GET = privateRoute<{ id: string }>(
  async (_, __, { id }) => (await getBill(id)) ?? missingBill(),
  billingStaff,
);
