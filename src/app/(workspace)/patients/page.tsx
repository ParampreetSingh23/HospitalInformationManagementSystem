import { requireUser } from "@/lib/access";
import { PatientDirectory } from "@/features/patients/directory";
import { todayIST } from "@/features/patients/model";

export const metadata = { title: "Patients" };
export default async function PatientsPage() {
  const actor = await requireUser();
  return (
    <PatientDirectory canWrite={actor.role !== "DOCTOR"} today={todayIST()} />
  );
}
