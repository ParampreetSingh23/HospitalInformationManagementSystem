"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BedDouble, ClipboardCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PatientAvatar } from "@/features/patients/avatar";
import { displayDate } from "@/features/patients/model";
import { dateIST, visitTime, type Visit } from "@/features/scheduling/model";
import { Notice, StatusBadge } from "@/features/scheduling/ui";
import {
  clinicalFields,
  medicineFields,
  type ConsultationRecord,
} from "./model";
import { ConsultationForm } from "./form";

type Props = {
  canAdmit: boolean;
  visit: Visit;
  initial: ConsultationRecord | null;
};
export function Consultation({ visit, initial, canAdmit }: Props) {
  const [record, setRecord] = useState(initial);
  const cache = useQueryClient();
  const { patient, doctor } = visit;
  const returnTo = "/appointments?date=" + dateIST(visit.startsAt);
  function completed(result: ConsultationRecord) {
    setRecord(result);
    void cache.invalidateQueries({ queryKey: ["visits"] });
    void cache.invalidateQueries({ queryKey: ["dashboard"] });
    window.scrollTo(0, 0);
  }
  return (
    <div className="mx-auto max-w-[1100px]">
      <Link
        className="inline-flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
        href={returnTo}
      >
        <ArrowLeft size={16} />
        Appointments
      </Link>
      <div className="mt-1 mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-medium tracking-tight">
          {record ? "Consultation summary" : "Consultation"}
        </h1>
        <StatusBadge status={record ? "COMPLETED" : "CHECKED_IN"} />
      </div>
      {record && !initial && (
        <div className="mb-5">
          <Notice message="Consultation saved. The visit is complete." />
        </div>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
        <aside
          className="min-w-0 rounded-2xl border border-line lg:sticky lg:top-6"
          aria-label="Appointment details"
        >
          <div className="flex items-center gap-3 rounded-t-2xl bg-lavender p-5">
            <PatientAvatar name={patient.fullName} />
            <div className="min-w-0 wrap-anywhere">
              <h2 className="text-lg font-medium">{patient.fullName}</h2>
              <p className="mt-1 text-sm text-slate">UHID {patient.uhid}</p>
            </div>
          </div>
          <dl className="grid gap-5 p-5 text-sm wrap-anywhere sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <dt className="mb-1 text-slate">Appointment</dt>
              <dd className="font-medium">
                {displayDate(visit.startsAt)} · {visitTime(visit.startsAt)} IST
              </dd>
            </div>
            <div>
              <dt className="mb-1 text-slate">Doctor</dt>
              <dd>{doctor.name}</dd>
              <dd className="text-slate">{visit.department}</dd>
            </div>
            <div className="sm:max-lg:col-span-2">
              <dt className="mb-1 text-slate">Reason for visit</dt>
              <dd className="whitespace-pre-wrap">{visit.reason}</dd>
            </div>
          </dl>
          <div className="grid gap-2 border-t border-line p-4">
            {record && canAdmit && (
              <Button asChild className="w-full">
                <Link href={"/admissions/new?appointmentId=" + visit.id}>
                  <BedDouble size={16} />
                  Admit patient
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" className="w-full">
              <Link href={"/patients/" + patient.id + "?section=visits"}>
                <UserRound size={16} />
                Patient history
              </Link>
            </Button>
          </div>
        </aside>
        {record ? (
          <Summary record={record} returnTo={returnTo} />
        ) : (
          <ConsultationForm visit={visit} onComplete={completed} />
        )}
      </div>
    </div>
  );
}

function Summary({
  record,
  returnTo,
}: {
  record: ConsultationRecord;
  returnTo: string;
}) {
  return (
    <div className="min-w-0 space-y-5">
      <section className="rounded-2xl border border-line p-5 sm:p-6">
        <h2 className="mb-5 flex items-center gap-2 text-lg font-medium">
          <ClipboardCheck size={20} />
          Visit details
        </h2>
        <dl className="grid gap-5 sm:grid-cols-2">
          {(Object.keys(clinicalFields) as (keyof typeof clinicalFields)[]).map(
            (name) => (
              <div key={name} className="min-w-0">
                <dt className="mb-1 text-sm text-slate">
                  {clinicalFields[name].label}
                </dt>
                <dd className="whitespace-pre-wrap wrap-anywhere">
                  {record[name]}
                </dd>
              </div>
            ),
          )}
        </dl>
      </section>
      <section className="rounded-2xl border border-line p-5 sm:p-6">
        <h2 className="mb-3 text-lg font-medium">Prescription</h2>
        {record.prescription.length === 0 ? (
          <p className="text-sm text-slate">No prescription items recorded.</p>
        ) : (
          <ol className="divide-y divide-line">
            {record.prescription.map((row, i) => (
              <li key={i} className="py-3">
                <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  {(
                    Object.keys(
                      medicineFields,
                    ) as (keyof typeof medicineFields)[]
                  ).map((name) => (
                    <div key={name}>
                      <dt className="mb-1 text-slate">
                        {medicineFields[name].label}
                      </dt>
                      <dd className="font-medium wrap-anywhere">{row[name]}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ol>
        )}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate wrap-anywhere">
          Recorded by {record.recordedBy.name}
          <br />
          {displayDate(record.completedAt)} · {visitTime(record.completedAt)}{" "}
          IST
        </p>
        <Button asChild>
          <Link href={returnTo}>Back to queue</Link>
        </Button>
      </div>
    </div>
  );
}
