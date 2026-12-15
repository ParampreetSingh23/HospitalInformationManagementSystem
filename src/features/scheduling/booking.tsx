"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock } from "lucide-react";
import { api, save } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { displayDate, type PatientList } from "@/features/patients/model";
import {
  bookingSchema,
  visitTime,
  shiftDay,
  type Visit,
  type DoctorProfile,
} from "./model";
import { Alert, inputStyle, fieldStyle } from "./ui";

type Patient = Visit["patient"];
function ChoosePatient({ select }: { select: (p: Patient) => void }) {
  const [search, setSearch] = useState("");
  const results = useQuery({
    queryKey: ["patients", "lookup", search],
    queryFn: ({ signal }) =>
      api<PatientList>("patients?pageSize=5&q=" + encodeURIComponent(search), {
        signal,
      }),
  });
  return (
    <div className="grid gap-2">
      <label className={fieldStyle}>
        Find patient
        <input
          className={inputStyle}
          value={search}
          type="search"
          maxLength={120}
          placeholder="Search name, phone or UHID"
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {results.isError ? (
        <Alert message="Could not load patients. Please retry." />
      ) : results.isPending ? (
        <p role="status">Loading patients…</p>
      ) : results.data.data.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {results.data.data.map((p) => (
            <li key={p.id}>
              <button
                className="flex min-h-11 w-full cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-left text-sm hover:bg-surface"
                type="button"
                onClick={() => select(p)}
              >
                <span className="font-medium wrap-anywhere">{p.fullName}</span>
                <span className="text-slate">
                  {p.uhid} · {p.phone}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-sm">No matching patients.</p>
      )}
      <Link
        className="justify-self-start py-2 text-sm text-blue underline"
        href="/patients/new"
      >
        Register patient
      </Link>
    </div>
  );
}

export function Booking({
  initial,
  doctors,
  today,
}: {
  initial: Patient | null;
  doctors: DoctorProfile[];
  today: string;
}) {
  const [patient, setPatient] = useState(initial);
  const [date, setDate] = useState(today);
  const [doctorId, setDoctorId] = useState(
    doctors.find((d) => d.id === "demo-general-medicine")?.id ??
      doctors[0]?.id ??
      "",
  );
  const [reason, setReason] = useState("");
  const [selected, setSelected] = useState("");
  const router = useRouter();
  const cache = useQueryClient();
  const doctor = doctors.find((d) => d.id === doctorId);
  const slots = useQuery({
    queryKey: ["slots", doctorId, date],
    enabled: !!doctor && date >= today,
    queryFn: async ({ signal }) =>
      (
        await api<{ data: string[] }>(
          "doctors/" + doctorId + "/slots?date=" + date,
          { signal },
        )
      ).data,
    staleTime: 0,
  });
  const current = slots.data?.includes(selected) ? selected : "";
  const booking = useMutation({
    mutationFn: async () => {
      const input = bookingSchema.safeParse({
        reason,
        patientId: patient?.id,
        doctorId,
        department: doctor?.department,
        startsAt: current,
      });
      if (!input.success) throw new Error(input.error.issues[0].message);
      return save<Visit>("appointments", "POST", input.data);
    },
    onSuccess: (visit) => {
      void cache.invalidateQueries({ queryKey: ["visits"] });
      void cache.invalidateQueries({ queryKey: ["slots"] });
      router.replace("/appointments?date=" + date + "&booked=" + visit.id);
    },
    onError: () => {
      void slots.refetch();
    },
  });
  const busy = booking.isPending || booking.isSuccess;
  function update(date: string, id: string) {
    setDate(date);
    setDoctorId(id);
    setSelected("");
    booking.reset();
  }
  const back = initial ? "/patients/" + initial.id : "/appointments";
  return (
    <div className="mx-auto max-w-4xl">
      <Link
        className="inline-flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
        href={back}
      >
        <ArrowLeft size={16} />
        {initial ? "Patient profile" : "Appointments"}
      </Link>
      <h1 className="mb-6 text-[28px] font-medium tracking-tight">
        Book appointment
      </h1>
      {!patient ? (
        <ChoosePatient select={setPatient} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy && current) booking.mutate();
          }}
        >
          <fieldset disabled={busy} className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-lavender p-5">
              <div className="min-w-0 wrap-anywhere">
                <h2 className="text-lg font-medium">{patient.fullName}</h2>
                <p className="text-sm text-slate">UHID {patient.uhid}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPatient(null);
                  setSelected("");
                  setReason("");
                  booking.reset();
                }}
              >
                Change patient
              </Button>
            </div>
            {!doctor ? (
              <Alert message="There are no active doctors. Ask an Admin to add a doctor." />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className={fieldStyle}>
                    Department
                    <select
                      className={inputStyle}
                      value={doctor.department}
                      onChange={(e) =>
                        update(
                          date,
                          doctors.find((d) => d.department === e.target.value)!
                            .id,
                        )
                      }
                    >
                      {[...new Set(doctors.map((d) => d.department))].map(
                        (dept) => (
                          <option key={dept}>{dept}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className={fieldStyle}>
                    Doctor
                    <select
                      className={inputStyle}
                      value={doctorId}
                      onChange={(e) => update(date, e.target.value)}
                    >
                      {doctors
                        .filter((d) => d.department === doctor.department)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className={fieldStyle}>
                    Appointment date
                    <input
                      type="date"
                      className={inputStyle}
                      min={today}
                      required
                      value={date}
                      onChange={(e) => update(e.target.value, doctorId)}
                    />
                  </label>
                </div>
                <section
                  className="rounded-2xl border border-line p-4 sm:p-5"
                  aria-label="Open slots"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-medium">
                      <CalendarClock size={18} />
                      Available times
                    </h2>
                    <span className="text-sm text-slate">30 minutes · IST</span>
                  </div>
                  {!date || date < today ? (
                    <p>Choose today or a future date.</p>
                  ) : slots.isPending ? (
                    <p role="status">Checking availability…</p>
                  ) : slots.isError ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      Could not load availability.
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => slots.refetch()}
                      >
                        Retry
                      </Button>
                    </div>
                  ) : !slots.data.length ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      No open slots for this date.
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => update(shiftDay(date, 1), doctorId)}
                      >
                        Next day
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                      {slots.data.map((s) => (
                        <Button
                          key={s}
                          type="button"
                          variant={current === s ? "default" : "outline"}
                          className="px-2 py-2 tabular-nums"
                          aria-pressed={current === s}
                          onClick={() => {
                            setSelected(s);
                            booking.reset();
                          }}
                        >
                          {visitTime(s)}
                        </Button>
                      ))}
                    </div>
                  )}
                </section>
                <label className={fieldStyle}>
                  Reason for visit
                  <textarea
                    rows={2}
                    className={inputStyle}
                    required
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                {booking.isError && <Alert message={booking.error.message} />}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p role="status" className="text-sm text-slate wrap-anywhere">
                    {current
                      ? doctor.name +
                        " · " +
                        displayDate(date) +
                        " at " +
                        visitTime(current) +
                        " IST"
                      : "Select an available time."}
                  </p>
                  <Button
                    type="submit"
                    disabled={!current || !reason.trim() || busy}
                  >
                    {busy ? "Booking…" : "Book appointment"}
                  </Button>
                </div>
              </>
            )}
          </fieldset>
        </form>
      )}
    </div>
  );
}
