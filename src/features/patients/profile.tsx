"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Pencil,
  CalendarPlus,
} from "lucide-react";
import { Bills } from "@/features/billing/list";
import { StayList } from "@/features/admissions/list";
import { VisitList } from "@/features/scheduling/visits";
import { Button } from "@/components/ui/button";
import { PatientForm } from "./form";
import { PatientAvatar } from "./avatar";
import { ageOn, displayDate, genderLabels, type PatientProfile } from "./model";

const emptyStates = {
  Discharges: "No discharges recorded.",
};
type Section =
  "Overview" | "Visits" | "Admissions" | "Billing" | keyof typeof emptyStates;
type Props = {
  initial: PatientProfile;
  today: string;
  canWrite: boolean;
  clinicalAccess: boolean;
};
function Details({
  title,
  fields,
}: {
  title: string;
  fields: [string, string][];
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-line p-5 sm:p-6">
      <h2 className="text-lg font-medium">{title}</h2>
      <dl className="mt-4 grid gap-5">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-slate">{label}</dt>
            <dd className="mt-1 whitespace-pre-wrap wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
export function PatientRecord({
  initial,
  today,
  canWrite,
  clinicalAccess,
}: Props) {
  const search = useSearchParams();
  const [patient, setPatient] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [section, setSection] = useState<Section>(
    canWrite && search.get("section") === "billing"
      ? "Billing"
      : search.get("section") === "admissions"
        ? "Admissions"
        : search.get("section") === "visits"
          ? "Visits"
          : "Overview",
  );
  const [notice, setNotice] = useState(
    search.get("registered") === "1" && canWrite
      ? "Patient registered. UHID " + initial.uhid
      : "",
  );
  const filters = new URLSearchParams(search);
  filters.delete("registered");
  filters.delete("section");
  const suffix = filters.size ? "?" + filters : "";
  useEffect(() => {
    if (search.has("registered"))
      window.history.replaceState(null, "", window.location.pathname + suffix);
  }, [search, suffix]);

  if (editing)
    return (
      <PatientForm
        patient={patient}
        today={today}
        onCancel={() => setEditing(false)}
        onSaved={(saved) => {
          setPatient(saved);
          setEditing(false);
          setNotice("Patient details updated.");
          setSection("Overview");
          window.scrollTo(0, 0);
        }}
      />
    );
  const sections: Section[] = canWrite
    ? ["Overview", "Visits", "Admissions", "Billing", "Discharges"]
    : ["Overview", "Visits", "Admissions", "Discharges"];
  return (
    <>
      <Link
        className="inline-flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
        href={"/patients" + suffix}
      >
        <ArrowLeft size={16} />
        Patients
      </Link>
      {notice && (
        <p
          className="my-3 flex items-center gap-2 rounded-xl bg-teal p-3 text-sm font-medium text-[#187574]"
          role="status"
        >
          <CheckCircle2 size={18} />
          {notice}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4 rounded-2xl border border-line p-5 sm:p-6">
        <PatientAvatar name={patient.fullName} large />
        <div className="min-w-0 flex-1 basis-44">
          <h1 className="text-[24px] font-medium tracking-tight wrap-anywhere">
            {patient.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate">
            <span className="font-medium text-ink">UHID {patient.uhid}</span> ·{" "}
            {ageOn(patient.dateOfBirth, today)} yrs ·{" "}
            {genderLabels[patient.gender]}
          </p>
        </div>
        {canWrite && (
          <Button
            variant="outline"
            onClick={() => {
              setEditing(true);
              setNotice("");
            }}
          >
            <Pencil size={16} />
            Edit patient
          </Button>
        )}
        {canWrite && (
          <Button asChild>
            <Link href={"/appointments/new?patientId=" + patient.id}>
              <CalendarPlus size={16} />
              Book appointment
            </Link>
          </Button>
        )}
      </div>
      <div
        role="group"
        aria-label="Patient history"
        className="my-5 flex flex-wrap gap-2 p-1"
      >
        {sections.map((name) => (
          <Button
            type="button"
            variant={section === name ? "default" : "outline"}
            aria-pressed={section === name}
            key={name}
            className="px-4 py-2"
            onClick={() => setSection(name)}
          >
            {name}
          </Button>
        ))}
      </div>
      {section === "Overview" ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Details
            title="Patient details"
            fields={[
              ["Date of birth", displayDate(patient.dateOfBirth)],
              ["Phone number", patient.phone],
              ["Address", patient.address],
              ["Registered", displayDate(patient.createdAt)],
            ]}
          />
          <Details
            title="Emergency contact"
            fields={[
              ["Contact name", patient.emergencyName],
              ["Emergency phone", patient.emergencyPhone],
            ]}
          />
        </div>
      ) : section === "Visits" ? (
        <VisitList
          clinicalAccess={clinicalAccess}
          filters={{ patientId: patient.id }}
          today={today}
          canWrite={canWrite}
        />
      ) : section === "Billing" ? (
        <Bills patientId={patient.id} />
      ) : section === "Admissions" ? (
        <StayList patientId={patient.id} canWrite={canWrite} />
      ) : (
        <section className="grid justify-items-center gap-3 rounded-2xl border border-line px-5 py-14 text-center">
          <FileText size={24} className="text-slate" />
          <h2 className="text-lg font-medium">{section}</h2>
          <p className="text-sm text-slate">{emptyStates[section]}</p>
        </section>
      )}
    </>
  );
}
