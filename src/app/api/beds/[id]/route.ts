import { privateRoute, jsonBody, failure } from "@/lib/access";
import { db } from "@/lib/db";
import { changeBed } from "@/features/admissions/model";
import { bedFields } from "@/features/admissions/service";

export const PATCH = privateRoute<{ id: string }>(
  async (_, request, { id }) => {
    const data = changeBed.parse(await jsonBody(request));
    const [bed] = await db.bed.updateManyAndReturn({
      where: { id, status: { not: "OCCUPIED" } },
      data,
      select: bedFields,
    });
    if (bed) return bed;
    if (!(await db.bed.findUnique({ where: { id }, select: { id: true } })))
      return failure(404, "BED_NOT_FOUND", "Bed not found.");
    return failure(
      409,
      "BED_OCCUPIED",
      "An occupied bed can only be released at discharge.",
    );
  },
  ["ADMIN"],
);
