import { requireUser } from "@/lib/access";
import { getDoctors } from "@/features/scheduling/service";
import { DoctorDirectory } from "@/features/scheduling/doctors";
export const metadata = { title: "Doctors" };
export default async function DoctorsPage() {
  const actor = await requireUser();
  return (
    <DoctorDirectory initial={await getDoctors(actor)} role={actor.role} />
  );
}
