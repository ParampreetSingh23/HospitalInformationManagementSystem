import { privateRoute, jsonBody, failure } from "@/lib/access";
import { db } from "@/lib/db";
import { wardSchema } from "@/features/admissions/model";
import {
  admissionStaff,
  getWards,
  uniqueConflict,
  wardFields,
} from "@/features/admissions/service";

export const GET = privateRoute(() => getWards(), admissionStaff);
export const POST = privateRoute(
  async (_, request) => {
    const { name, rooms } = wardSchema.parse(await jsonBody(request));
    try {
      const data = await db.ward.create({
        data: { name, rooms: { create: rooms.map((number) => ({ number })) } },
        select: wardFields,
      });
      return Response.json(
        { data },
        { status: 201, headers: { "Cache-Control": "private, no-store" } },
      );
    } catch (error) {
      if (uniqueConflict(error))
        return failure(409, "DUPLICATE_WARD", "This ward already exists.");
      throw error;
    }
  },
  ["ADMIN"],
);
