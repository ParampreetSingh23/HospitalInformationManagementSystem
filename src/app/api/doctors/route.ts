import { jsonBody, privateRoute } from "@/lib/access";
import { db } from "@/lib/db";
import { doctorSchema } from "@/features/scheduling/model";
import { doctorFields, getDoctors } from "@/features/scheduling/service";

export const GET = privateRoute((actor, request) =>
  getDoctors(
    actor,
    new URL(request.url).searchParams.get("department") || undefined,
  ),
);

export const POST = privateRoute(
  async (_, request) => {
    const { availability, ...input } = doctorSchema.parse(
      await jsonBody(request),
    );
    const data = await db.doctor.create({
      data: { ...input, availability: { create: availability } },
      select: doctorFields,
    });
    return Response.json(
      { data },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  },
  ["ADMIN"],
);
