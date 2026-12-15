import { requireUser } from "@/lib/access";
import { getDoctors } from "@/features/scheduling/service";
import { OpdQueue } from "@/features/scheduling/visits";
import { todayIST } from "@/features/patients/model";
export const metadata = { title: "Appointments" };
export default async function Schedule() {
  const actor = await requireUser();
  const doctors = await getDoctors(actor);
  return (
    <OpdQueue
      canWrite={actor.role !== "DOCTOR"}
      doctors={doctors.map(({ id, name }) => ({ id, name }))}
      today={todayIST()}
    />
  );
}
