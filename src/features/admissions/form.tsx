"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChoosePatient } from "@/features/patients/choose-patient";
import { Alert, fieldStyle, inputStyle } from "@/features/scheduling/ui";
import { Button } from "@/components/ui/button";
import { save } from "@/lib/api";
import { admissionSchema, bedLocation, type Stay } from "./model";
import { BedGrid, useBeds, WardPicker } from "./beds";
type Props = {
  initial: Stay["patient"] | null;
  consultationId?: string;
  doctorId?: string;
  doctors: (Stay["doctor"] & { department: string })[];
  now: string;
};
export function AdmissionForm({
  initial,
  consultationId,
  doctorId,
  doctors,
  now,
}: Props) {
  const [patient, setPatient] = useState(initial);
  const [attending, setAttending] = useState(
    doctors.find((d) => d.id === doctorId)?.id ?? "",
  );
  const [when, setWhen] = useState(now);
  const [reason, setReason] = useState("");
  const [ward, setWard] = useState("");
  const [selected, setSelected] = useState("");
  const beds = useBeds();
  const cache = useQueryClient();
  const router = useRouter();
  const doctor = doctors.find((d) => d.id === attending);
  const choices = beds.data ?? [];
  const wards = Array.from(
    new Map(choices.map((b) => [b.room.ward.id, b.room.ward])).values(),
  );
  const bed = choices.find(
    (b) => b.id === selected && b.status === "AVAILABLE",
  );
  const admission = useMutation({
    mutationFn: async () => {
      if (!reason.trim()) throw new Error("Enter a reason for admission.");
      const input = admissionSchema.safeParse({
        patientId: patient?.id,
        doctorId: attending,
        department: doctor?.department,
        consultationId,
        reason,
        admittedAt: when + ":00+05:30",
        bedId: bed?.id,
      });
      if (!input.success) throw new Error(input.error.issues[0].message);
      return save<Stay>("admissions", "POST", input.data);
    },
    onSuccess: (stay) => {
      for (const key of [
        "admissions",
        "beds",
        "dashboard",
        "patients",
        "bills",
      ])
        void cache.invalidateQueries({ queryKey: [key] });
      router.replace("/admissions/" + stay.id + "?created=1");
    },
    onError: () => {
      void beds.refetch();
    },
  });
  const busy = admission.isPending || admission.isSuccess;
  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/admissions"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
      >
        <ArrowLeft size={16} />
        Inpatients
      </Link>
      <h1 className="mb-6 text-[28px] font-medium tracking-tight">
        Admit patient
      </h1>
      {!patient ? (
        <ChoosePatient select={setPatient} />
      ) : (
        <form
          className="grid items-start gap-6 lg:grid-cols-[350px_minmax(0,1fr)]"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              bed &&
              doctor &&
              !busy &&
              window.confirm(
                "Admit " +
                  patient.fullName +
                  " (" +
                  patient.uhid +
                  ") with " +
                  doctor.name +
                  " to " +
                  bedLocation(bed) +
                  "?",
              )
            )
              admission.mutate();
          }}
        >
          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-5 rounded-2xl border border-line p-5 lg:sticky lg:top-6"
          >
            <div className="rounded-xl bg-lavender p-4 wrap-anywhere">
              <h2 className="text-lg font-medium">{patient.fullName}</h2>
              <p className="mt-1 text-sm text-slate">UHID {patient.uhid}</p>
              {consultationId ? (
                <p className="mt-2 text-sm">Linked to completed visit</p>
              ) : (
                <button
                  type="button"
                  className="mt-2 min-h-11 cursor-pointer text-sm underline"
                  onClick={() => {
                    setPatient(null);
                    setReason("");
                    setSelected("");
                    admission.reset();
                  }}
                >
                  Change patient
                </button>
              )}
            </div>
            <label className={fieldStyle}>
              Attending doctor
              <select
                required
                className={inputStyle}
                value={attending}
                onChange={(e) => setAttending(e.target.value)}
              >
                <option value="">Choose doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {d.department}
                  </option>
                ))}
              </select>
            </label>
            {doctor && (
              <p className="-mt-3 text-sm text-slate wrap-anywhere">
                Department · {doctor.department}
              </p>
            )}
            <label className={fieldStyle}>
              Admission time (IST)
              <input
                className={inputStyle}
                type="datetime-local"
                required
                min="1900-01-01T00:00"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
              />
            </label>
            <label className={fieldStyle}>
              Reason for admission
              <textarea
                rows={3}
                required
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={inputStyle}
              />
            </label>
          </fieldset>
          <section className="grid min-w-0 gap-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-medium">Select a bed</h2>
                <p className="mt-1 text-sm text-slate">
                  {
                    choices.filter(
                      (b) =>
                        b.status === "AVAILABLE" &&
                        (!ward || ward === b.room.ward.id),
                    ).length
                  }{" "}
                  beds available
                </p>
              </div>
              <WardPicker
                wards={wards}
                value={ward}
                change={(id) => {
                  setWard(id);
                  setSelected("");
                }}
              />
            </div>
            <BedGrid
              query={beds}
              wardId={ward}
              busy={busy}
              choice={{
                id: bed?.id ?? "",
                select: (id) => {
                  setSelected(id);
                  admission.reset();
                },
              }}
            />
            <div className="sticky bottom-0 grid gap-3 border-t border-line bg-white py-4">
              {admission.error && <Alert message={admission.error.message} />}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium wrap-anywhere">
                  {bed ? bedLocation(bed) : "Choose an available bed"}
                </p>
                <Button
                  type="submit"
                  disabled={busy || !bed || !doctor || beds.isError}
                >
                  {busy ? "Admitting…" : "Confirm admission"}
                </Button>
              </div>
            </div>
          </section>
        </form>
      )}
    </div>
  );
}
