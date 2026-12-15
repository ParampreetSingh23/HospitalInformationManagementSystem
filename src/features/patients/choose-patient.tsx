"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Alert, inputStyle, fieldStyle } from "@/features/scheduling/ui";
import type { PatientList } from "./model";
type Patient = { id: string; fullName: string; uhid: string };
export function ChoosePatient({ select }: { select: (p: Patient) => void }) {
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
