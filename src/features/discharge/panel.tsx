"use client";
import Link from "next/link";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PatientAvatar } from "@/features/patients/avatar";
import { Alert, Notice } from "@/features/scheduling/ui";
import { Badge } from "@/features/admissions/badge";
import { bedLocation, stayTime } from "@/features/admissions/model";
import { ChargeLines, useBill } from "@/features/billing/ledger";
import { BillTotals } from "@/features/billing/ui";
import { money } from "@/features/billing/model";
import { save } from "@/lib/api";
import { DraftForm, Summary } from "./draft";
import type { Encounter, RecordData, FinalInput } from "./model";

export function DischargePanel({
  stay,
  now,
  admin,
}: {
  stay: Encounter;
  now: string;
  admin: boolean;
}) {
  const path = "admissions/" + stay.id + "/discharge";
  const { patient, bed } = stay;
  const [record, setRecord] = useState(stay.discharge);
  const [editing, setEditing] = useState(!stay.discharge);
  const [message, setMessage] = useState("");
  const [review, setReview] = useState<FinalInput | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const cache = useQueryClient();
  const router = useRouter();
  const ledger = useBill(stay.bill?.id);
  const bill = ledger.data;
  const final = !!record?.finalizedAt;
  const ready =
    record &&
    !editing &&
    bill &&
    !bill.closedAt &&
    bill.status === "PAID" &&
    !ledger.isFetching &&
    !ledger.isError;
  function saved(data: RecordData) {
    setRecord(data);
    setEditing(false);
    setMessage(
      data.finalizedAt
        ? "Discharge complete. Bed " +
            bed.number +
            " was released and the bill was closed."
        : "Draft saved. The bed remains occupied.",
    );
    for (const key of ["admissions", "bills", "beds", "patients", "dashboard"])
      void cache.invalidateQueries({ queryKey: [key] });
    router.refresh();
    window.scrollTo(0, 0);
  }
  const finish = useMutation({
    mutationFn: (input: FinalInput) =>
      save<RecordData>(path + "/finalize", "POST", input),
    onSuccess: saved,
    onError: () => {
      void ledger.refetch();
    },
    onSettled: () => dialog.current?.close(),
  });
  const billLink = "/bills/" + stay.bill?.id + "?from=discharge";
  return (
    <div className="mx-auto grid max-w-6xl gap-5 wrap-anywhere">
      <Link
        href={"/admissions/" + stay.id}
        className="inline-flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
      >
        <ArrowLeft size={16} />
        Admission IP-{stay.number}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-medium tracking-tight">
          {final
            ? "Discharge summary"
            : record
              ? "Review discharge"
              : "Prepare discharge"}
        </h1>
        <Badge
          status={
            final ? "DISCHARGED" : record ? "DISCHARGE_PENDING" : "ADMITTED"
          }
        />
      </div>
      {message && <Notice message={message} />}
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
        <section className="min-w-0 rounded-2xl border border-line">
          <div className="flex items-center gap-3 rounded-t-2xl bg-lavender p-5">
            <PatientAvatar name={patient.fullName} />
            <div>
              <h2 className="text-lg font-medium">{patient.fullName}</h2>
              <p className="text-sm text-slate">
                UHID {patient.uhid} · {stay.doctor.name}
              </p>
            </div>
          </div>
          <div className="grid gap-5 p-5">
            <div className="grid gap-1 border-b border-line pb-4 text-sm">
              <p className="font-medium">{bedLocation(bed)}</p>
              <p className="text-slate">Admitted {stayTime(stay.admittedAt)}</p>
            </div>
            {editing ? (
              <DraftForm
                path={path}
                now={now}
                admittedAt={stay.admittedAt}
                draft={record}
                onSaved={saved}
                cancel={() => setEditing(false)}
              />
            ) : (
              record && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm text-slate">Discharge time</p>
                      <p className="mt-1 font-medium">
                        {stayTime(record.dischargeAt)}
                      </p>
                    </div>
                    {!final && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setEditing(true);
                          setMessage("");
                          finish.reset();
                        }}
                      >
                        <Pencil size={16} />
                        Edit draft
                      </Button>
                    )}
                  </div>
                  <Summary record={record} />
                  <div className="grid gap-2 border-t border-line pt-4 text-sm text-slate">
                    <p>Prepared by {record.preparedBy.name}</p>
                    {record.finalizedAt && (
                      <p>
                        Finalised by {record.finalizedBy?.name} ·{" "}
                        {stayTime(record.finalizedAt)}
                      </p>
                    )}
                  </div>
                </>
              )
            )}
          </div>
        </section>
        <aside className="grid min-w-0 gap-4">
          {!admin ? (
            <div className="rounded-2xl bg-surface p-5 text-sm">
              {final
                ? "This discharge is final and read-only."
                : "An Admin reviews the bill and finalises discharge after you save the draft."}
            </div>
          ) : !stay.bill ? (
            <Alert message="This admission has no linked bill." />
          ) : ledger.isError ? (
            <div>
              <Alert message={ledger.error.message} />
              <Button variant="outline" onClick={() => ledger.refetch()}>
                Retry
              </Button>
            </div>
          ) : !bill ? (
            <p role="status">Loading final bill…</p>
          ) : (
            <>
              <section className="rounded-2xl border border-line p-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-medium">
                    Final bill #{bill.number}
                  </h2>
                  <Button
                    className="px-3 py-2"
                    variant="ghost"
                    disabled={ledger.isFetching}
                    onClick={() => ledger.refetch()}
                  >
                    <RefreshCw size={16} />
                    Refresh
                  </Button>
                </div>
                {bill.items.length ? (
                  <ChargeLines items={bill.items} />
                ) : (
                  <p className="text-sm text-slate">No charges recorded.</p>
                )}
              </section>
              <BillTotals bill={bill} />
              {final ? (
                <div className="grid gap-2">
                  <Button asChild>
                    <Link
                      href={"/patients/" + patient.id + "?section=discharges"}
                    >
                      Discharge history
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={"/admissions/beds?wardId=" + bed.room.ward.id}>
                      Bed board
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={billLink}>View closed bill</Link>
                  </Button>
                </div>
              ) : (
                <>
                  {bill.status === "NO_CHARGES" ? (
                    <Alert message="Discharge blocked. Add at least one charge to the bill." />
                  ) : bill.balancePaise > 0 ? (
                    <Alert
                      message={
                        "Discharge blocked. Settle " +
                        money(bill.balancePaise) +
                        " before finalising."
                      }
                    />
                  ) : (
                    <Notice message="The bill is fully paid." />
                  )}
                  {editing ? (
                    <p className="text-sm text-slate">
                      Save the draft to continue to billing or final discharge.
                    </p>
                  ) : (
                    <Button asChild variant="outline">
                      <Link href={billLink}>
                        {bill.balancePaise
                          ? "Record payment"
                          : bill.totalPaise
                            ? "Review bill"
                            : "Add charges"}
                      </Link>
                    </Button>
                  )}
                  {finish.error && <Alert message={finish.error.message} />}
                  <Button
                    disabled={!ready || finish.isPending}
                    onClick={() => {
                      if (!ready || !record) return;
                      setReview({
                        version: record.version,
                        totalPaise: bill.totalPaise,
                      });
                      dialog.current?.showModal();
                    }}
                  >
                    Finalise discharge
                  </Button>
                </>
              )}
            </>
          )}
        </aside>
      </div>
      {admin && (
        <dialog
          ref={dialog}
          aria-label="Confirm discharge"
          onCancel={(e) => {
            if (finish.isPending) e.preventDefault();
          }}
          className="fixed inset-0 m-auto w-[min(460px,92vw)] rounded-[28px] p-6 text-ink shadow-[0_16px_48px_-8px_rgba(5,0,56,0.12)] backdrop:bg-ink/30"
        >
          <h2 className="text-xl font-medium">Finalise discharge?</h2>
          <p className="mt-4 font-medium">
            {patient.fullName} · {patient.uhid}
          </p>
          <p className="mt-1 text-sm">
            IP-{stay.number} · {bedLocation(bed)}
          </p>
          <p className="my-4 rounded-xl bg-teal p-4 text-sm">
            Total {money(review?.totalPaise ?? 0)} · Outstanding {money(0)}
          </p>
          <p className="text-sm text-slate">
            This will close the bill, lock the summary and release bed{" "}
            {bed.number}. This action cannot be undone.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              disabled={finish.isPending}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </Button>
            <Button
              disabled={finish.isPending || !review}
              onClick={() => {
                if (review && !finish.isPending) finish.mutate(review);
              }}
            >
              {finish.isPending ? "Finalising…" : "Confirm discharge"}
            </Button>
          </div>
        </dialog>
      )}
    </div>
  );
}
