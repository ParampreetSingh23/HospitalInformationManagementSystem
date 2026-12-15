"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { api, save } from "@/lib/api";
import { displayDate } from "@/features/patients/model";
import { PatientAvatar } from "@/features/patients/avatar";
import { Button } from "@/components/ui/button";
import {
  dateIST,
  serviceDate,
  shiftDay,
  statusLabels,
  transitions,
  visitTime,
  type Visit,
  type Visits,
  type Transition,
} from "./model";
import { inputStyle, fieldStyle, StatusBadge, Alert, Notice } from "./ui";

type Filters = {
  patientId?: string;
  date?: string;
  status?: string;
  doctorId?: string;
  q?: string;
};
type Common = { today: string; canWrite: boolean; clinicalAccess: boolean };
const titles: Record<Transition, string> = {
  CONFIRMED: "Confirm",
  CHECKED_IN: "Check in",
  CANCELLED: "Cancel",
};

function rowLabel(visit: Visit) {
  return (
    visit.patient.fullName +
    " (" +
    visit.patient.uhid +
    ") · " +
    displayDate(visit.startsAt) +
    ", " +
    visitTime(visit.startsAt) +
    " IST"
  );
}

export function VisitList({
  filters,
  today,
  canWrite,
  clinicalAccess,
  booked,
}: { filters: Filters; booked?: string } & Common) {
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const cache = useQueryClient();
  const isHistory = !!filters.patientId;
  const params = new URLSearchParams({ page: String(page) });
  for (const [key, value] of Object.entries(filters))
    if (value) params.set(key, value);
  const list = useQuery({
    queryKey: ["visits", params.toString()],
    queryFn: ({ signal }) => api<Visits>("appointments?" + params, { signal }),
    staleTime: 0,
  });
  const change = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Transition }) =>
      save<Visit>("appointments/" + id, "PATCH", { status }),
    onSuccess: (visit) =>
      setNotice(statusLabels[visit.status] + " · " + rowLabel(visit)),
    onSettled: async () => {
      await Promise.all(
        ["visits", "slots", "patients", "dashboard"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
  function update(visit: Visit, status: Transition) {
    if (
      status === "CANCELLED" &&
      !window.confirm(
        "Cancel this appointment?\n" +
          rowLabel(visit) +
          "\n" +
          visit.doctor.name +
          "\nThe time slot will be released.",
      )
    )
      return;
    setNotice("");
    change.mutate({ id: visit.id, status });
  }
  if (list.isPending)
    return (
      <p role="status" className="py-10 text-center text-sm text-slate">
        Loading appointments…
      </p>
    );
  if (list.isError)
    return (
      <div className="grid gap-4">
        <Alert message="Could not load appointments." />
        <Button variant="outline" onClick={() => list.refetch()}>
          Try again
        </Button>
      </div>
    );
  const { meta, data } = list.data;
  const added = data.find((v) => v.id === booked);
  return (
    <div className="space-y-4">
      {change.isError ? (
        <Alert message={change.error.message} />
      ) : notice ? (
        <Notice message={notice} />
      ) : (
        added?.status === "BOOKED" && (
          <Notice message={"Appointment booked · " + rowLabel(added)} />
        )
      )}
      <div className="rounded-2xl border border-line">
        {!data.length ? (
          <section className="grid justify-items-center gap-3 p-9 text-center">
            <CalendarDays className="text-steel" />
            <h2 className="text-lg font-medium">
              {isHistory ? "No visits recorded" : "No matching appointments"}
            </h2>
            {!isHistory && (
              <p className="text-sm text-slate">
                Try a different day or change the filters.
              </p>
            )}
          </section>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-t-2xl bg-surface px-5 py-4">
              <h2 className="font-medium">
                {isHistory
                  ? "Visit history"
                  : displayDate(filters.date ?? today) + " · IST"}
              </h2>
              <span className="text-sm text-slate" aria-live="polite">
                {meta.total} {meta.total === 1 ? "visit" : "visits"}
              </span>
            </div>
            <ul className="divide-y divide-line">
              {data.map((v) => {
                const visitDay = dateIST(v.startsAt);
                const actions = canWrite ? transitions[v.status] : [];
                const showConsultation =
                  clinicalAccess &&
                  (v.status === "CHECKED_IN" || v.status === "COMPLETED");
                return (
                  <li
                    key={v.id}
                    className={
                      "grid items-center gap-4 p-5 md:grid-cols-2 xl:grid-cols-[90px_minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1fr)_115px_210px] " +
                      (booked === v.id && v.status === "BOOKED"
                        ? "bg-cream"
                        : "")
                    }
                  >
                    <div className="flex items-center justify-between gap-3 md:max-xl:col-span-2 xl:block">
                      <div>
                        <p className="text-lg font-medium tabular-nums">
                          {visitTime(v.startsAt)}
                        </p>
                        {isHistory && (
                          <p className="text-xs text-slate">
                            {displayDate(v.startsAt)}
                          </p>
                        )}
                      </div>
                      <div className="xl:hidden">
                        <StatusBadge status={v.status} />
                      </div>
                    </div>
                    <div className="flex min-w-0 items-center gap-3">
                      <PatientAvatar name={v.patient.fullName} />
                      <div className="min-w-0 text-sm">
                        <Link
                          className="font-medium wrap-anywhere hover:underline"
                          href={"/patients/" + v.patient.id}
                        >
                          {v.patient.fullName}
                        </Link>
                        <p className="mt-1 text-slate">{v.patient.uhid}</p>
                      </div>
                    </div>
                    <div className="text-sm wrap-anywhere">
                      <p className="font-medium">{v.doctor.name}</p>
                      <p className="mt-1 text-slate">{v.department}</p>
                    </div>
                    <p className="text-sm text-slate wrap-anywhere">
                      {v.reason}
                    </p>
                    <div className="hidden xl:block">
                      <StatusBadge status={v.status} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 md:justify-end">
                      {actions.map((action) => {
                        const notToday =
                          action === "CHECKED_IN" && visitDay !== today;
                        return notToday ? (
                          <span className="text-xs text-slate" key={action}>
                            Check-in on visit day
                          </span>
                        ) : (
                          <Button
                            key={action}
                            type="button"
                            variant={
                              action === "CANCELLED" ? "outline" : "default"
                            }
                            className="px-4 py-2"
                            disabled={change.isPending}
                            onClick={() => update(v, action)}
                          >
                            {change.isPending &&
                            change.variables.id === v.id &&
                            change.variables.status === action
                              ? "Saving…"
                              : titles[action]}
                          </Button>
                        );
                      })}
                      {showConsultation ? (
                        <Button
                          asChild
                          variant={
                            v.status === "CHECKED_IN" ? "default" : "outline"
                          }
                          className="px-4 py-2"
                        >
                          <Link
                            href={"/appointments/" + v.id + "/consultation"}
                            prefetch={false}
                          >
                            {v.status === "CHECKED_IN"
                              ? "Start consultation"
                              : "View consultation"}
                          </Link>
                        </Button>
                      ) : canWrite && v.status === "COMPLETED" ? (
                        <Button asChild variant="outline">
                          <Link href={"/admissions/new?appointmentId=" + v.id}>
                            Admit patient
                          </Link>
                        </Button>
                      ) : (
                        !actions.length &&
                        !isHistory && (
                          <Button
                            asChild
                            variant="outline"
                            className="px-4 py-2"
                          >
                            <Link href={"/patients/" + v.patient.id}>
                              View patient
                            </Link>
                          </Button>
                        )
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {(meta.total > meta.pageSize || page > 1) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
            <Button
              variant="ghost"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm">Page {page}</span>
            <Button
              variant="ghost"
              disabled={meta.total <= page * meta.pageSize}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function OpdQueue({
  doctors,
  today,
  canWrite,
  clinicalAccess,
}: { doctors: Visit["doctor"][] } & Common) {
  const search = useSearchParams();
  const parsed = serviceDate.safeParse(search.get("date"));
  const date = parsed.success ? parsed.data : today;
  const status = search.get("status") ?? "";
  const doctorId = search.get("doctorId") ?? "";
  const q = search.get("q") ?? "";
  const filters = { date, doctorId, status, q };
  function apply(patch: Partial<Filters>) {
    const params = new URLSearchParams({ ...filters, ...patch });
    for (const key of [...params.keys()])
      if (!params.get(key)) params.delete(key);
    window.history.replaceState(null, "", "/appointments?" + params);
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium tracking-tight">
            {canWrite ? "Appointments" : "My appointments"}
          </h1>
          <p className="mt-1 text-sm text-slate">
            {canWrite
              ? "Manage bookings and check patients in for their visits."
              : "Your assigned outpatient visits."}
          </p>
        </div>
        {canWrite && (
          <Button asChild className="max-[479px]:w-full">
            <Link href="/appointments/new">
              <CalendarPlus size={17} />
              Book appointment
            </Link>
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-full items-end gap-1 sm:w-auto">
          <Button
            aria-label="Previous day"
            variant="outline"
            className="px-3"
            onClick={() => apply({ date: shiftDay(date, -1) })}
          >
            <ChevronLeft size={16} />
          </Button>
          <label className={fieldStyle + " flex-1"}>
            Date (IST)
            <input
              type="date"
              className={inputStyle}
              value={date}
              onChange={(e) => {
                if (serviceDate.safeParse(e.target.value).success)
                  apply({ date: e.target.value });
              }}
            />
          </label>
          <Button
            aria-label="Next day"
            variant="outline"
            className="px-3"
            onClick={() => apply({ date: shiftDay(date, 1) })}
          >
            <ChevronRight size={16} />
          </Button>
        </div>
        {canWrite && (
          <label className={fieldStyle + " flex-1 basis-44"}>
            Doctor
            <select
              className={inputStyle}
              value={doctorId}
              onChange={(e) => apply({ doctorId: e.target.value })}
            >
              <option value="">All doctors</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={fieldStyle + " flex-1 basis-36"}>
          Status
          <select
            className={inputStyle}
            value={status}
            onChange={(e) => apply({ status: e.target.value })}
          >
            <option value="">All statuses</option>
            {canWrite && (
              <option value="NON_CANCELLED">Excluding cancelled</option>
            )}
            {Object.entries(statusLabels)
              .filter(([key]) => canWrite || key !== "CANCELLED")
              .map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
          </select>
        </label>
        <label className={fieldStyle + " flex-1 basis-48"}>
          Patient
          <input
            type="search"
            placeholder="Name or UHID"
            className={inputStyle}
            value={q}
            maxLength={120}
            onChange={(e) => apply({ q: e.target.value })}
          />
        </label>
        {(status || doctorId || q || date !== today) && (
          <Button
            variant="outline"
            onClick={() =>
              apply({ date: today, status: "", doctorId: "", q: "" })
            }
          >
            Reset
          </Button>
        )}
      </div>
      <VisitList
        clinicalAccess={clinicalAccess}
        key={search.toString()}
        filters={filters}
        today={today}
        canWrite={canWrite}
        booked={search.get("booked") ?? undefined}
      />
    </div>
  );
}
