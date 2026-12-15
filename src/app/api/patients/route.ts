import { privateRoute, jsonBody } from "@/lib/access";
import { db } from "@/lib/db";
import { patientSchema } from "@/features/patients/model";
import {
  listPatients,
  patientWriters,
  profileData,
  profileFields,
} from "@/features/patients/service";

export const GET = privateRoute(async (actor, request) => {
  const result = await listPatients(actor, new URL(request.url).searchParams);
  return Response.json(result, {
    headers: { "Cache-Control": "private, no-store" },
  });
});

export const POST = privateRoute(async (_, request) => {
  const input = patientSchema.parse(await jsonBody(request));
  const patient = await db.patient.create({
    data: { ...input, dateOfBirth: new Date(input.dateOfBirth) },
    select: profileFields,
  });
  return Response.json(
    { data: profileData(patient) },
    {
      status: 201,
      headers: {
        "Cache-Control": "private, no-store",
        Location: "/api/patients/" + patient.id,
      },
    },
  );
}, patientWriters);
