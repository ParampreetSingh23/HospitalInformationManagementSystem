import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { readDischarge } from "@/features/discharge/service";
import { DischargePanel } from "@/features/discharge/panel";
import { localMinute } from "@/features/admissions/model";
export const metadata = { title: "Discharge" };
export default async function DischargePage({
  params,
}: PageProps<"/admissions/[id]/discharge">) {
  const actor = await requireUser();
  const stay = await readDischarge(actor, (await params).id);
  if (!stay) notFound();
  const record = stay.discharge;
  return (
    <DischargePanel
      key={stay.id}
      admin={actor.role === "ADMIN"}
      now={localMinute(new Date())}
      stay={{
        ...stay,
        admittedAt: stay.admittedAt.toISOString(),
        discharge: record
          ? {
              ...record,
              dischargeAt: record.dischargeAt.toISOString(),
              updatedAt: record.updatedAt.toISOString(),
              finalizedAt: record.finalizedAt?.toISOString() ?? null,
            }
          : null,
      }}
    />
  );
}
