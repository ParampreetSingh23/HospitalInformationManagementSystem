import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/access";
import { db } from "@/lib/db";
import { getDoctors } from "@/features/scheduling/service";
import { AdmissionForm } from "@/features/admissions/form";
import { localMinute } from "@/features/admissions/model";
export const metadata = { title: "Admit patient" };
export default async function AdmitPage({
  searchParams,
}: PageProps<"/admissions/new">) {
  const actor = await requireUser();
  if (actor.role === "DOCTOR") notFound();
  const { appointmentId, patientId } = await searchParams;
  const select = { id: true, uhid: true, fullName: true };
  const visit =
    typeof appointmentId === "string"
      ? await db.appointment.findFirst({
          where: { id: appointmentId, status: "COMPLETED" },
          select: {
            doctorId: true,
            patient: { select },
            consultation: {
              select: { id: true, admission: { select: { id: true } } },
            },
          },
        })
      : null;
  if (appointmentId !== undefined && !visit?.consultation) notFound();
  if (visit?.consultation?.admission)
    redirect("/admissions/" + visit.consultation.admission.id);
  const patient =
    visit?.patient ??
    (typeof patientId === "string"
      ? await db.patient.findUnique({ where: { id: patientId }, select })
      : null);
  if (patientId !== undefined && patient?.id !== patientId) notFound();
  if (patient) {
    const current = await db.admission.findFirst({
      where: { patientId: patient.id, status: { not: "DISCHARGED" } },
      select: { id: true },
    });
    if (current) redirect("/admissions/" + current.id);
  }
  const doctors = (await getDoctors(actor))
    .filter((d) => d.active)
    .map(({ id, name, department }) => ({ id, name, department }));
  return (
    <AdmissionForm
      key={visit?.consultation?.id ?? patient?.id}
      initial={patient}
      consultationId={visit?.consultation?.id}
      doctorId={visit?.doctorId}
      doctors={doctors}
      now={localMinute(new Date())}
    />
  );
}
