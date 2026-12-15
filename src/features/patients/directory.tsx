"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ageOn, displayDate, genderLabels, type PatientList } from "./model";
import { PatientAvatar } from "./avatar";

export function PatientDirectory({
  canWrite,
  today,
}: {
  canWrite: boolean;
  today: string;
}) {
  const search = useSearchParams();
  const term = search.get("q") ?? "";
  const gender = search.get("gender") ?? "";
  const page = Number(search.get("page") || 1);
  const [text, setText] = useState(term);

  function update(q: string, gender: string, page = 1) {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (gender) params.set("gender", gender);
    if (page > 1) params.set("page", String(page));
    window.history.replaceState(
      null,
      "",
      params.size ? "/patients?" + params : "/patients",
    );
  }
  useEffect(() => {
    if (text.trim() === term) return;
    const timer = setTimeout(() => update(text, gender), 250);
    return () => clearTimeout(timer);
  }, [text, term, gender]);

  const query = search.toString();
  const { data, isPending, isError, refetch } = useQuery<PatientList>({
    queryKey: ["patients", query],
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/patients?" + query, { signal });
      if (response.status === 401) window.location.replace("/login");
      if (!response.ok) throw new Error("Could not load patients.");
      return response.json();
    },
  });
  const filtered = !!(term || gender || page > 1);
  const clear = () => {
    setText("");
    update("", "");
  };
  const suffix = query ? "?" + query : "";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium tracking-tight">
            {canWrite ? "Patients" : "My patients"}
          </h1>
          <p className="mt-1 text-sm text-slate">
            {canWrite
              ? "Find an existing record before registering a patient."
              : "Patients assigned to your visits and admissions appear here."}
          </p>
        </div>
        {canWrite && (
          <Button asChild className="max-[479px]:w-full">
            <Link href={"/patients/new" + suffix}>
              <UserPlus size={17} />
              Register patient
            </Link>
          </Button>
        )}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <label className="relative w-full sm:max-w-96" htmlFor="patient-search">
          <span className="sr-only">Search patients</span>
          <Search
            className="pointer-events-none absolute top-3 left-3.5 text-steel"
            size={19}
          />
          <input
            type="search"
            id="patient-search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search name, UHID or phone"
            maxLength={120}
            className="h-11 w-full rounded-lg border border-steel bg-surface px-3 pl-10 text-base placeholder:text-steel sm:text-sm"
          />
        </label>
        <select
          aria-label="Filter by gender"
          value={gender}
          onChange={(e) => update(text, e.target.value)}
          className="h-11 rounded-full border border-steel bg-white px-4 text-sm"
        >
          <option value="">All genders</option>
          {Object.entries(genderLabels).map(([key, label]) => (
            <option value={key} key={key}>
              {label}
            </option>
          ))}
        </select>
        {(term || gender) && (
          <Button variant="ghost" className="px-3" onClick={clear}>
            <X size={15} />
            Clear filters
          </Button>
        )}
        <p aria-live="polite" className="ml-auto text-sm text-slate">
          {data &&
            data.meta.total +
              " " +
              (data.meta.total === 1 ? "patient" : "patients")}
        </p>
      </div>
      <div className="mt-5 rounded-2xl border border-line">
        {isPending ? (
          <div
            role="status"
            className="animate-pulse p-8 text-center text-sm text-slate"
          >
            Loading patients…
          </div>
        ) : isError ? (
          <div role="alert" className="grid justify-items-center gap-3 p-8">
            Could not load patients.
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
            <Button variant="ghost" onClick={clear}>
              Reset filters
            </Button>
          </div>
        ) : data.data.length === 0 ? (
          <div className="grid justify-items-center gap-3 p-10 text-center">
            <UsersRound size={26} className="text-slate" />
            <h2 className="text-lg font-medium">
              {filtered
                ? "No matching patients"
                : canWrite
                  ? "No patients registered"
                  : "No assigned patients"}
            </h2>
            {filtered ? (
              <Button variant="outline" onClick={clear}>
                Clear filters
              </Button>
            ) : (
              canWrite && (
                <p className="text-sm text-slate">
                  Use Register patient to create the first record.
                </p>
              )
            )}
          </div>
        ) : (
          <>
            <div
              aria-hidden
              className="hidden grid-cols-[2fr_1fr_1.1fr_1.1fr_1fr_24px] gap-3 rounded-t-2xl bg-surface px-6 py-3.5 text-[13px] font-medium text-slate lg:grid"
            >
              <span>Patient</span>
              <span>UHID</span>
              <span>Age / Gender</span>
              <span>Phone</span>
              <span>Registered</span>
              <span />
            </div>
            <ul className="divide-y divide-line">
              {data.data.map((p) => (
                <li key={p.id}>
                  <Link
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-4 text-sm hover:bg-surface lg:grid-cols-[2fr_1fr_1.1fr_1.1fr_1fr_24px] lg:px-6"
                    href={"/patients/" + p.id + suffix}
                  >
                    <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                      <PatientAvatar name={p.fullName} />
                      <span className="wrap-anywhere font-medium group-hover:underline">
                        {p.fullName}
                      </span>
                    </div>
                    <span className="text-slate tabular-nums">
                      <span className="sr-only">UHID </span>
                      {p.uhid}
                    </span>
                    <span className="text-right text-slate lg:text-left">
                      {ageOn(p.dateOfBirth, today)} yrs ·{" "}
                      {genderLabels[p.gender]}
                    </span>
                    <span className="tabular-nums">{p.phone}</span>
                    <span className="hidden text-slate lg:block">
                      {displayDate(p.createdAt)}
                    </span>
                    <ArrowRight
                      size={18}
                      className="justify-self-end text-steel group-hover:text-ink"
                    />
                  </Link>
                </li>
              ))}
            </ul>
            {data.meta.total > data.meta.pageSize && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
                <Button
                  variant="ghost"
                  className="px-3"
                  disabled={page <= 1}
                  onClick={() => update(term, gender, page - 1)}
                >
                  <ChevronLeft size={16} />
                  Previous
                </Button>
                <span className="text-sm">
                  Page {page} of{" "}
                  {Math.ceil(data.meta.total / data.meta.pageSize)}
                </span>
                <Button
                  variant="ghost"
                  className="px-3"
                  disabled={page * data.meta.pageSize >= data.meta.total}
                  onClick={() => update(term, gender, page + 1)}
                >
                  Next
                  <ChevronRight size={16} />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
