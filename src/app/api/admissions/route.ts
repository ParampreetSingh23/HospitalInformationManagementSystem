import { privateRoute, jsonBody } from "@/lib/access";
import {
  admissionStaff,
  admit,
  listStays,
} from "@/features/admissions/service";

export const GET = privateRoute(async (actor, request) =>
  Response.json(await listStays(actor, new URL(request.url).searchParams), {
    headers: { "Cache-Control": "private, no-store" },
  }),
);
export const POST = privateRoute(
  async (_, request) => admit(await jsonBody(request)),
  admissionStaff,
);
