import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { getDoctors } from "@/features/scheduling/service";
import { findPatient } from "@/features/patients/service";
import { Booking } from "@/features/scheduling/booking";
import { todayIST } from "@/features/patients/model";

export const metadata = { title: "Book appointment" };
export default async function BookPage({
  searchParams,
}: PageProps<"/appointments/new">) {
  const actor = await requireUser();
  if (actor.role === "DOCTOR") notFound();
  const { patientId } = await searchParams;
  const patient =
    typeof patientId === "string" ? await findPatient(actor, patientId) : null;
  if (patientId && !patient) notFound();
  const doctors = await getDoctors(actor);
  return (
    <Booking
      initial={
        patient
          ? { id: patient.id, fullName: patient.fullName, uhid: patient.uhid }
          : null
      }
      doctors={doctors.filter((d) => d.active)}
      today={todayIST()}
    />
  );
}
