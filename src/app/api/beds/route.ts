import { privateRoute, jsonBody, failure } from "@/lib/access";
import { db } from "@/lib/db";
import { bedSchema } from "@/features/admissions/model";
import {
  admissionStaff,
  bedFields,
  getBeds,
  uniqueConflict,
} from "@/features/admissions/service";

export const GET = privateRoute(
  (_, request) => getBeds(new URL(request.url).searchParams),
  admissionStaff,
);
export const POST = privateRoute(
  async (_, request) => {
    const input = bedSchema.parse(await jsonBody(request));
    if (
      !(await db.room.findUnique({
        where: { id: input.roomId },
        select: { id: true },
      }))
    )
      return failure(404, "ROOM_NOT_FOUND", "Room not found.");
    try {
      const data = await db.bed.create({ data: input, select: bedFields });
      return Response.json(
        { data },
        { status: 201, headers: { "Cache-Control": "private, no-store" } },
      );
    } catch (error) {
      if (uniqueConflict(error))
        return failure(
          409,
          "DUPLICATE_BED",
          "That bed number already exists in this room.",
        );
      throw error;
    }
  },
  ["ADMIN"],
);
