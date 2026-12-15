"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PatientAvatar } from "@/features/patients/avatar";
import { displayDate } from "@/features/patients/model";
import { inputStyle, fieldStyle, Alert } from "@/features/scheduling/ui";
import { api } from "@/lib/api";
import { money, statusNames, type BillList } from "./model";
import { PaymentBadge } from "./ui";

export function Bills({
  patientId,
  admin,
}: {
  patientId?: string;
  admin?: boolean;
}) {
  const search = useSearchParams();
  const [historyPage, setPage] = useState(1);
  const filters = patientId
    ? new URLSearchParams({ patientId, page: String(historyPage) })
    : new URLSearchParams(search);
  const page = Number(filters.get("page") || 1);
  const params = filters.toString();
  function change(key: string, value: string) {
    if (patientId) return setPage(Number(value));
    const updated = new URLSearchParams(window.location.search);
    if (key !== "page") updated.delete("page");
    if (value) updated.set(key, value);
    else updated.delete(key);
    window.history.replaceState(
      null,
      "",
      "/bills" + (updated.size ? "?" + updated : ""),
    );
  }
  const result = useQuery({
    queryKey: ["bills", "list", params],
    queryFn: ({ signal }) => api<BillList>("bills?" + params, { signal }),
    staleTime: 0,
  });
  const { data, meta } = result.data ?? {};
  return (
    <div className="grid min-w-0 gap-6">
      {patientId ? (
        <h2 className="text-xl font-medium">Billing history</h2>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-[32px] font-medium tracking-tight">
                Billing
              </h1>
              <p className="mt-1 text-sm text-slate">
                Review inpatient charges, payments and outstanding balances.
              </p>
            </div>
            {admin && (
              <Button asChild variant="outline">
                <Link href="/bills/rates">
                  <SlidersHorizontal size={16} />
                  Manage rates
                </Link>
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-4">
            <label className={fieldStyle + " flex-[2_1_280px]"}>
              Find a bill
              <span className="relative">
                <Search
                  size={17}
                  className="absolute top-3.5 left-3 text-slate"
                />
                <input
                  type="search"
                  maxLength={120}
                  className={inputStyle + " pl-10"}
                  placeholder="Patient name, UHID or bill number"
                  value={filters.get("q") ?? ""}
                  onChange={(e) => change("q", e.target.value)}
                />
              </span>
            </label>
            <label className={fieldStyle + " flex-1 basis-52"}>
              Payment status
              <select
                className={inputStyle}
                value={filters.get("status") ?? ""}
                onChange={(e) => change("status", e.target.value)}
              >
                <option value="">All statuses</option>
                <option value="OUTSTANDING">Outstanding balance</option>
                {Object.entries(statusNames).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
      {result.isError ? (
        <div>
          <Alert message={result.error.message} />
          <Button variant="outline" onClick={() => result.refetch()}>
            Retry
          </Button>
        </div>
      ) : !data || !meta ? (
        <p role="status" className="rounded-xl bg-surface p-6">
          Loading bills…
        </p>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-line text-sm">
          <div role="status" className="bg-surface px-5 py-3 font-medium">
            {meta.total} {meta.total === 1 ? "bill" : "bills"}
          </div>
          {!data.length ? (
            <div className="grid justify-items-center gap-3 px-5 py-12 text-slate">
              <p>
                {patientId
                  ? "No bills recorded."
                  : "No bills match these filters."}
              </p>
              {!patientId && (
                <Button asChild variant="outline">
                  <Link href="/bills">Clear filters</Link>
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((b) => (
                <li key={b.id}>
                  <Link
                    href={
                      "/bills/" +
                      b.id +
                      (patientId ? "?from=patient" : params ? "?" + params : "")
                    }
                    className="grid items-center gap-4 p-5 wrap-anywhere hover:bg-surface md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_auto]"
                  >
                    <div className="flex items-center gap-3">
                      {!patientId && <PatientAvatar name={b.fullName} />}
                      <div>
                        <div className="text-base font-medium">
                          {patientId ? "Bill #" + b.number : b.fullName}
                        </div>
                        <div className="mt-1 text-slate">
                          {patientId ? displayDate(b.createdAt) : b.uhid}
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="font-medium">
                        {patientId
                          ? "IP-" + b.admissionNumber
                          : "Bill #" + b.number}
                      </div>
                      <div className="mt-1 text-slate">
                        {patientId
                          ? b.closedAt
                            ? "Closed"
                            : "Open"
                          : displayDate(b.createdAt)}
                      </div>
                    </div>
                    <div className="tabular-nums">
                      <p className="text-slate">Grand total</p>
                      <p className="mt-1 font-medium">{money(b.totalPaise)}</p>
                    </div>
                    <div className="tabular-nums">
                      <p className="text-slate">Outstanding</p>
                      <p className="mt-1 font-medium">
                        {money(b.balancePaise)}
                      </p>
                    </div>
                    <div className="flex min-w-36 items-center justify-between gap-3">
                      <PaymentBadge status={b.status} />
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
