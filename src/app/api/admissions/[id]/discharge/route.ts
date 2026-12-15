import { privateRoute, jsonBody } from "@/lib/access";
import { draftSchema } from "@/features/discharge/model";
import {
  clinicalStaff,
  missing,
  readDischarge,
  saveDraft,
} from "@/features/discharge/service";
export const GET = privateRoute<{ id: string }>(
  async (actor, _, { id }) => (await readDischarge(actor, id)) ?? missing(),
  clinicalStaff,
);
export const PUT = privateRoute<{ id: string }>(
  async (actor, request, { id }) =>
    saveDraft(actor, id, draftSchema.parse(await jsonBody(request))),
  clinicalStaff,
);
