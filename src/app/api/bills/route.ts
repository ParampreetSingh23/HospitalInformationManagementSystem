import { privateRoute } from "@/lib/access";
import { billingStaff, listBills } from "@/features/billing/service";
export const GET = privateRoute(
  async (_, request) =>
    Response.json(await listBills(new URL(request.url).searchParams), {
      headers: { "Cache-Control": "private, no-store" },
    }),
  billingStaff,
);
