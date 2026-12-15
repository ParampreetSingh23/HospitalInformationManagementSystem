"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BedDouble, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PatientAvatar } from "@/features/patients/avatar";
import { inputStyle, fieldStyle, Alert } from "@/features/scheduling/ui";
import { api } from "@/lib/api";
import {
  admissionLabels,
  stayTime,
  type StayList as Result,
  type Ward,
} from "./model";
import { Badge } from "./badge";

export function StayList({
  patientId,
  canWrite,
  wards = [],
  discharges = false,
  clinicalAccess = false,
}: {
  patientId?: string;
  canWrite: boolean;
  wards?: Ward[];
  discharges?: boolean;
  clinicalAccess?: boolean;
}) {
  const query = useSearchParams();
  const [historyPage, setHistoryPage] = useState(1);
  const filters = patientId
    ? new URLSearchParams({
        patientId,
        page: String(historyPage),
        ...(discharges ? { status: "DISCHARGED" } : {}),
      })
    : new URLSearchParams(query);
  const page = Number(filters.get("page") || 1);
  const params = filters.toString();
  function change(field: string, value: string) {
    if (patientId) return setHistoryPage(Number(value));
    if (field !== "page") filters.delete("page");
    if (value) filters.set(field, value);
    else filters.delete(field);
    window.history.replaceState(
      null,
      "",
      "/admissions" + (filters.size ? "?" + filters : ""),
    );
  }
  const result = useQuery({
    queryKey: ["admissions", params],
    queryFn: ({ signal }) => api<Result>("admissions?" + params, { signal }),
    staleTime: 0,
  });
  const { data, meta } = result.data ?? {};
  const title = canWrite ? "Inpatients" : "My inpatients";
  const active = data?.find((s) => s.status !== "DISCHARGED");
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {patientId ? (
          <h2 className="text-xl font-medium">
            {discharges ? "Discharge history" : "Admission history"}
          </h2>
        ) : (
          <div>
            <h1 className="text-[32px] font-medium tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-slate">
              {canWrite
                ? "Track admissions and bed assignments across wards."
                : "Stays assigned to you as attending doctor."}
            </p>
          </div>
        )}
        {canWrite && !discharges && (
          <div className="flex flex-wrap gap-2">
            {!patientId && (
              <Button asChild variant="outline">
                <Link href="/admissions/beds">
                  <BedDouble size={16} />
                  Bed board
                </Link>
              </Button>
            )}
            {patientId && active ? (
              <Button asChild>
                <Link href={"/admissions/" + active.id}>Current stay</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link
                  href={
                    "/admissions/new" +
                    (patientId ? "?patientId=" + patientId : "")
                  }
                >
                  <Plus size={16} />
                  Admit patient
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
      {!patientId && (
        <div className="flex flex-wrap gap-4">
          <label className={fieldStyle + " flex-1 basis-64"}>
            Find patient
            <input
              type="search"
              maxLength={120}
              className={inputStyle}
              placeholder="Search name or UHID"
              value={filters.get("q") ?? ""}
              onChange={(e) => change("q", e.target.value)}
            />
          </label>
          {canWrite && (
            <label className={fieldStyle + " flex-1 basis-48"}>
              Ward
              <select
                className={inputStyle}
                value={filters.get("wardId") ?? ""}
                onChange={(e) => change("wardId", e.target.value)}
              >
                <option value="">All wards</option>
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={fieldStyle + " flex-1 basis-48"}>
            Admission status
            <select
              className={inputStyle}
              value={filters.get("status") ?? "CURRENT"}
              onChange={(e) => change("status", e.target.value)}
            >
              <option value="CURRENT">Current stays</option>
              <option value="ALL">All stays</option>
              {Object.entries(admissionLabels).map(([id, label]) => (
                <option value={id} key={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {result.isError ? (
        <div>
          <Alert message={result.error.message} />
          <Button variant="outline" onClick={() => result.refetch()}>
            Retry
          </Button>
        </div>
      ) : !data || !meta ? (
        <p role="status">Loading stays…</p>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-line text-sm">
          <div className="bg-surface px-5 py-3 font-medium">
            {meta.total} {meta.total === 1 ? "stay" : "stays"}
          </div>
          {!data.length ? (
            <p className="px-5 py-12 text-center text-slate">
              {discharges
                ? "No discharges recorded."
                : patientId
                  ? "No admissions recorded."
                  : "No stays match these filters."}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((s) => (
                <li key={s.id}>
                  <Link
                    href={
                      "/admissions/" +
                      s.id +
                      (discharges
                        ? clinicalAccess
                          ? "/discharge"
                          : "?from=discharges"
                        : patientId
                          ? "?from=patient"
                          : params
                            ? "?" + params
                            : "")
                    }
                    className="grid items-center gap-4 p-5 wrap-anywhere hover:bg-surface sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_1fr_auto]"
                  >
                    <div className="flex items-center gap-3">
                      {!patientId && (
                        <PatientAvatar name={s.patient.fullName} />
                      )}
                      <div>
                        <div className="text-base font-medium">
                          {patientId ? "IP-" + s.number : s.patient.fullName}
                        </div>
                        <div className="mt-1 text-slate">
                          {patientId ? stayTime(s.admittedAt) : s.patient.uhid}
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="font-medium">{s.bed.room.ward.name}</div>
                      <div className="mt-1 text-slate">
                        Room {s.bed.room.number} · Bed {s.bed.number}
                      </div>
                    </div>
                    <div>
                      {s.doctor.name}
                      <div className="mt-1 text-slate">{s.department}</div>
                    </div>
                    <div>
                      {patientId ? (
                        discharges && s.discharge?.finalizedAt ? (
                          "Finalised " + stayTime(s.discharge.finalizedAt)
                        ) : (
                          s.reason
                        )
                      ) : (
                        <>
                          <span className="font-medium">IP-{s.number}</span>
                          <div className="mt-1 text-slate">
                            {stayTime(s.admittedAt)}
                          </div>
                        </>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <Badge status={s.status} />
                      <ArrowUpRight size={18} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {(page > 1 || meta.total > meta.pageSize) && (
            <div className="flex items-center justify-between border-t border-line p-3">
              <Button
                variant="ghost"
                disabled={page <= 1}
                onClick={() => change("page", String(page - 1))}
              >
                Previous
              </Button>
              Page {page}
              <Button
                variant="ghost"
                disabled={page * meta.pageSize >= meta.total}
                onClick={() => change("page", String(page + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
