import { privateRoute, failure } from "@/lib/access";
import { getStay } from "@/features/admissions/service";
export const GET = privateRoute<{ id: string }>(
  async (actor, _, { id }) =>
    (await getStay(actor, id)) ??
    failure(404, "ADMISSION_NOT_FOUND", "Admission not found."),
);
