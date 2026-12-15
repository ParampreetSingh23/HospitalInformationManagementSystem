import { failure, jsonBody, privateRoute } from "@/lib/access";
import { consultationSchema } from "@/features/consultations/model";
import {
  clinicians,
  consultationFor,
  completeConsultation,
} from "@/features/consultations/service";
import { missingVisit } from "@/features/scheduling/service";

type Params = { id: string };
export const GET = privateRoute<Params>(async (actor, _, { id }) => {
  const result = await consultationFor(actor, id);
  return (
    result?.record ??
    failure(404, "CONSULTATION_NOT_FOUND", "Consultation not found.")
  );
}, clinicians);

export const POST = privateRoute<Params>(async (actor, request, { id }) => {
  const input = consultationSchema.parse(await jsonBody(request));
  const result = await completeConsultation(actor, id, input);
  switch (result.outcome) {
    case "missing":
      return missingVisit();
    case "not-ready":
      return failure(
        409,
        "NOT_CHECKED_IN",
        "Check the patient in before recording a consultation.",
      );
    case "duplicate":
      return failure(
        409,
        "VISIT_COMPLETED",
        "This visit is already complete. Reload to see the saved consultation.",
      );
    case "saved":
      return Response.json(
        { data: result.record },
        { status: 201, headers: { "Cache-Control": "private, no-store" } },
      );
  }
}, clinicians);
