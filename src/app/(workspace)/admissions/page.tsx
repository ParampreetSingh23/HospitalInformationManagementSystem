import { requireUser } from "@/lib/access";
import { StayList } from "@/features/admissions/list";
import { getWards } from "@/features/admissions/service";
export const metadata = { title: "Inpatients" };
export default async function Inpatients() {
  const actor = await requireUser();
  const canWrite = actor.role !== "DOCTOR";
  return (
    <StayList canWrite={canWrite} wards={canWrite ? await getWards() : []} />
  );
}
