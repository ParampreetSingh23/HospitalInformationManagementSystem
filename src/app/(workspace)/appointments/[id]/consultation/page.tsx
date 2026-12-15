import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { consultationFor } from "@/features/consultations/service";
import { Consultation } from "@/features/consultations/consultation";

export const metadata = { title: "Consultation" };
export default async function ConsultationPage({
  params,
}: PageProps<"/appointments/[id]/consultation">) {
  const actor = await requireUser();
  const context = await consultationFor(actor, (await params).id);
  if (!context) notFound();
  return (
    <Consultation
      key={context.visit.id}
      visit={context.visit}
      initial={context.record}
      canAdmit={actor.role === "ADMIN"}
    />
  );
}
