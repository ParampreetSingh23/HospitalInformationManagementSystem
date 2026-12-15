"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PatientAvatar } from "@/features/patients/avatar";
import { Alert } from "@/features/scheduling/ui";
import { stayTime } from "@/features/admissions/model";
import { BillTotals } from "./ui";
import { categoryNames, modeNames, money, type Bill } from "./model";
import { ChargeForm, PaymentForm } from "./forms";

export function useBill(id?: string) {
  return useQuery({
    enabled: !!id,
    queryKey: ["bills", "detail", id],
    queryFn: async ({ signal }) =>
      (await api<{ data: Bill }>("bills/" + id, { signal })).data,
    staleTime: 0,
  });
}
export function Ledger({ id, admin }: { id: string; admin: boolean }) {
  const search = useSearchParams();
  const query = useBill(id);
  if (query.isError)
    return (
      <div className="grid justify-items-start gap-3">
        <Link href="/bills">Back to billing</Link>
        <Alert message={query.error.message} />
        <Button variant="outline" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  if (query.isPending)
    return (
      <p role="status" className="rounded-2xl bg-surface p-6">
        Loading bill…
      </p>
    );
  const bill = query.data;
  const patient = "/patients/" + bill.patientId + "?section=billing";
  const stay = "/admissions/" + bill.admissionId;
  const from = search.get("from");
  const discharge = admin && from === "discharge";
  const back = discharge
    ? stay + "/discharge"
    : from === "stay"
      ? stay
      : from === "patient"
        ? patient
        : "/bills" + (search.size ? "?" + search : "");
  return (
    <div className="mx-auto grid max-w-6xl gap-5 wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className="flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
          href={back}
        >
          <ArrowLeft size={16} />
          {discharge
            ? "Discharge"
            : from === "stay"
              ? "Admission"
              : from === "patient"
                ? "Billing history"
                : "Billing"}
        </Link>
        <Button
          variant="ghost"
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          <RefreshCw size={16} />
          Refresh
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-medium tracking-tight">
            Bill #{bill.number}
          </h1>
          <p className="mt-1 text-sm text-slate">
            {bill.closedAt
              ? "Closed · " + stayTime(bill.closedAt)
              : "Opened · " + stayTime(bill.createdAt)}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={stay}>
            Admission IP-{bill.admissionNumber}
            <ArrowUpRight size={16} />
          </Link>
        </Button>
      </div>
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5">
          <section className="min-w-0 rounded-2xl border border-line">
            <Link
              href={patient}
              className="flex items-center gap-3 rounded-t-2xl bg-lavender p-5"
            >
              <PatientAvatar name={bill.fullName} />
              <div>
                <h2 className="text-lg font-medium">{bill.fullName}</h2>
                <p className="text-sm text-slate">UHID {bill.uhid}</p>
              </div>
              <ArrowUpRight size={18} className="ml-auto" />
            </Link>
            <div className="grid gap-4 p-5">
              <h2 className="text-lg font-medium">Itemised charges</h2>
              {!bill.items.length ? (
                <p className="text-sm text-slate">No charges recorded.</p>
              ) : (
                <ChargeLines items={bill.items} />
              )}
              {!bill.closedAt && <ChargeForm bill={bill} />}
            </div>
          </section>
          <section className="rounded-2xl border border-line p-5">
            <h2 className="mb-4 text-lg font-medium">Payment history</h2>
            {!bill.payments.length ? (
              <p className="text-sm text-slate">No payments recorded.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {bill.payments.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="font-medium">
                        {modeNames[p.mode]}
                        {p.reference ? " · " + p.reference : ""}
                      </p>
                      <p className="mt-1 text-slate">
                        {stayTime(p.paidAt)} · {p.recordedBy.name}
                      </p>
                    </div>
                    <p className="font-medium tabular-nums">
                      {money(p.amountPaise)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="grid min-w-0 gap-5">
          <div aria-live="polite">
            <BillTotals bill={bill} />
          </div>
          {!bill.closedAt && bill.status === "PAID" && (
            <div className="grid gap-3 rounded-2xl border border-line p-5">
              <p role="status" className="text-sm">
                Payment complete. No balance remaining.
              </p>
              <Button asChild>
                <Link href={discharge ? back : stay}>
                  {discharge ? "Return to discharge" : "Return to admission"}
                </Link>
              </Button>
            </div>
          )}
          {!bill.closedAt && bill.balancePaise > 0 && (
            <PaymentForm bill={bill} />
          )}
          {bill.closedAt && (
            <p className="rounded-xl bg-surface p-4 text-sm">
              This bill is closed and read-only.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
export function ChargeLines({ items }: { items: Bill["items"] }) {
  return (
    <ul className="divide-y divide-line text-sm tabular-nums">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center justify-between gap-3 py-3"
        >
          <div className="min-w-0 flex-1 basis-48">
            <p className="font-medium">{item.description}</p>
            <p className="mt-1 text-slate">
              {categoryNames[item.category]} · {item.quantity} ×{" "}
              {money(item.unitPaise)}
            </p>
          </div>
          <p className="font-medium">{money(item.quantity * item.unitPaise)}</p>
        </li>
      ))}
    </ul>
  );
}
