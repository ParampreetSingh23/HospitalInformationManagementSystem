import { privateRoute, jsonBody } from "@/lib/access";
import { billingStaff, postEntry } from "@/features/billing/service";
import { itemInput } from "@/features/billing/model";
export const POST = privateRoute<{ id: string }>(
  async (actor, request, { id }) =>
    postEntry(actor, id, itemInput.parse(await jsonBody(request))),
  billingStaff,
);
