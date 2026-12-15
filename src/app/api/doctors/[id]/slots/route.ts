import { privateRoute } from "@/lib/access";
import { serviceDate } from "@/features/scheduling/model";
import { availableSlots } from "@/features/scheduling/service";

export const GET = privateRoute<{ id: string }>((actor, request, { id }) => {
  const date = serviceDate.parse(new URL(request.url).searchParams.get("date"));
  return availableSlots(actor, id, date);
});
