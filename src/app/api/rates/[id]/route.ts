import { db } from "@/lib/db";
import { privateRoute, jsonBody, failure } from "@/lib/access";
import { rateFields } from "@/features/billing/service";
import { rateChange } from "@/features/billing/model";
export const PATCH = privateRoute<{ id: string }>(
  async (_, request, { id }) => {
    const data = rateChange.parse(await jsonBody(request));
    const [rate] = await db.rate.updateManyAndReturn({
      where: { id },
      data,
      select: rateFields,
    });
    return rate ?? failure(404, "RATE_NOT_FOUND", "Rate not found.");
  },
  ["ADMIN"],
);
