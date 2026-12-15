import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { canConsult } from "@/features/consultations/service";
import { findPatient } from "@/features/patients/service";
import { PatientRecord } from "@/features/patients/profile";
import { todayIST } from "@/features/patients/model";

export const metadata = { title: "Patient profile" };
export default async function ProfilePage({
  params,
}: PageProps<"/patients/[id]">) {
  const actor = await requireUser();
  const patient = await findPatient(actor, (await params).id);
  if (!patient) notFound();
  return (
    <PatientRecord
      clinicalAccess={canConsult(actor)}
      key={patient.id + patient.updatedAt}
      initial={patient}
      today={todayIST()}
      canWrite={actor.role !== "DOCTOR"}
    />
  );
}
