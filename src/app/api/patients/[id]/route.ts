import { privateRoute, jsonBody, failure } from "@/lib/access";
import { db } from "@/lib/db";
import { z } from "zod";
import { patientChanges } from "@/features/patients/model";
import {
  findPatient,
  patientWriters,
  profileData,
  profileFields,
} from "@/features/patients/service";

type Params = { id: string };
const missing = () => failure(404, "PATIENT_NOT_FOUND", "Patient not found.");

export const GET = privateRoute<Params>(async (actor, _, { id }) => {
  return (await findPatient(actor, id)) ?? missing();
});

export const PATCH = privateRoute<Params>(async (_, request, { id }) => {
  const { dateOfBirth, ...input } = patientChanges.parse(
    await jsonBody(request),
  );
  const header = request.headers.get("if-match");
  const version =
    header === null
      ? null
      : z.iso.datetime().parse(header.replace(/^"(.+)"$/, "$1"));
  const [updated] = await db.patient.updateManyAndReturn({
    where: { id, ...(version && { updatedAt: new Date(version) }) },
    data: {
      ...input,
      ...(dateOfBirth && { dateOfBirth: new Date(dateOfBirth) }),
    },
    select: profileFields,
  });
  if (updated) return profileData(updated);
  if (
    version &&
    (await db.patient.findUnique({ where: { id }, select: { id: true } }))
  ) {
    return failure(
      409,
      "PATIENT_CHANGED",
      "Another staff member updated this record. Reload the profile before editing again.",
    );
  }
  return missing();
}, patientWriters);
