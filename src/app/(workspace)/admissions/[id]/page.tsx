import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BedDouble, ReceiptText } from "lucide-react";
import { requireUser } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { getStay } from "@/features/admissions/service";
import { Badge } from "@/features/admissions/badge";
import { stayTime } from "@/features/admissions/model";
import { PatientAvatar } from "@/features/patients/avatar";
import { Notice } from "@/features/scheduling/ui";
export const metadata = { title: "Admission details" };
export default async function StayPage({
  params,
  searchParams,
}: PageProps<"/admissions/[id]">) {
  const actor = await requireUser();
  const stay = await getStay(actor, (await params).id);
  if (!stay) notFound();
  const { patient, bed, bill } = stay;
  const search = await searchParams;
  const filters = new URLSearchParams();
  for (const key of ["wardId", "status", "page", "q"]) {
    const value = search[key];
    if (typeof value === "string") filters.set(key, value);
  }
  const profile = "/patients/" + patient.id + "?section=admissions";
  const back =
    search.from === "discharges"
      ? "/patients/" + patient.id + "?section=discharges"
      : search.from === "patient"
        ? profile
        : "/admissions" + (filters.size ? "?" + filters : "");
  return (
    <div className="mx-auto grid max-w-5xl gap-5 wrap-anywhere">
      <Link
        className="inline-flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
        href={back}
      >
        <ArrowLeft size={16} />
        {search.from === "discharges"
          ? "Discharge history"
          : search.from === "patient"
            ? "Admission history"
            : "Inpatients"}
      </Link>
      {search.created === "1" && stay.status === "ADMITTED" && (
        <Notice message="Patient admitted. Bed allocated and bill opened." />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-medium tracking-tight">
          Admission IP-{stay.number}
        </h1>
        <Badge status={stay.status} />
      </div>
      <div className="grid items-start gap-5 md:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-line">
          <div className="flex items-center gap-3 bg-lavender p-6">
            <PatientAvatar name={patient.fullName} />
            <div>
              <h2 className="text-xl font-medium">{patient.fullName}</h2>
              <div className="text-sm text-slate">UHID {patient.uhid}</div>
            </div>
          </div>
          <dl className="grid gap-5 p-6 text-sm sm:grid-cols-2">
            {Object.entries({
              "Attending doctor": stay.doctor.name,
              Department: stay.department,
              Admitted: stayTime(stay.admittedAt.toISOString()),
              "Reason for admission": stay.reason,
            }).map(([title, value]) => (
              <div key={title} className="last:col-span-full">
                <dt className="mb-1 text-slate">{title}</dt>
                <dd className="whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-line p-5">
            {(actor.role !== "DOCTOR" || stay.status !== "DISCHARGED") && (
              <Button asChild variant="outline">
                <Link href={profile}>Patient history</Link>
              </Button>
            )}
            {actor.role === "ADMIN" && stay.consultation && (
              <Button asChild variant="outline">
                <Link
                  href={
                    "/appointments/" +
                    stay.consultation.appointmentId +
                    "/consultation"
                  }
                >
                  View consultation
                </Link>
              </Button>
            )}
          </div>
        </section>
        <aside className="grid min-w-0 gap-5">
          {actor.role !== "RECEPTION" && (
            <Button asChild>
              <Link href={"/admissions/" + stay.id + "/discharge"}>
                {stay.status === "DISCHARGED"
                  ? "View discharge summary"
                  : stay.status === "DISCHARGE_PENDING"
                    ? "Review discharge"
                    : "Prepare discharge"}
              </Link>
            </Button>
          )}
          {stay.discharge?.finalizedAt && (
            <Notice
              message={
                "Discharge finalised on " +
                stayTime(stay.discharge.finalizedAt.toISOString()) +
                "."
              }
            />
          )}
          <section className="grid gap-3 rounded-2xl border border-line p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-medium">
                <BedDouble size={20} />
                Bed {bed.number}
              </h2>
              {stay.status !== "DISCHARGED" && <Badge status={bed.status} />}
            </div>
            <p className="text-sm text-slate">
              {bed.room.ward.name} · Room {bed.room.number} · {bed.type}
            </p>
            {actor.role !== "DOCTOR" && (
              <Button asChild variant="outline">
                <Link href={"/admissions/beds?wardId=" + bed.room.ward.id}>
                  Bed board
                </Link>
              </Button>
            )}
          </section>
          {bill && (
            <section className="rounded-2xl border border-line p-6">
              <h2 className="flex items-center gap-2 text-lg font-medium">
                <ReceiptText size={20} />
                {bill.closedAt ? "Closed" : "Open"} bill
              </h2>
              <p className="mt-2 text-sm text-slate">Bill #{bill.number}</p>
              <Button asChild variant="outline" className="mt-4 w-full">
                <Link href={"/bills/" + bill.id + "?from=stay"}>View bill</Link>
              </Button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
