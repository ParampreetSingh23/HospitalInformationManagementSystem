import { privateRoute, jsonBody } from "@/lib/access";
import { finalSchema } from "@/features/discharge/model";
import { finalize } from "@/features/discharge/service";
export const POST = privateRoute<{ id: string }>(
  async (actor, request, { id }) =>
    finalize(actor, id, finalSchema.parse(await jsonBody(request))),
  ["ADMIN"],
);
