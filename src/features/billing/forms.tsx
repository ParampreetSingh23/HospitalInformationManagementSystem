"use client";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { save } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Alert,
  Notice,
  inputStyle,
  fieldStyle,
} from "@/features/scheduling/ui";
import {
  categoryNames,
  modeNames,
  decimal,
  parseRupees,
  money,
  type Bill,
  type ItemInput,
  type PaymentInput,
} from "./model";
import { useRates } from "./rates";

type Entry = Omit<ItemInput, "requestId"> | Omit<PaymentInput, "requestId">;
type Review = { entry: Entry; summary: string; requestId: string };
function useEntry(bill: Bill, reset: () => void) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [review, setReview] = useState<Review | null>(null);
  const cache = useQueryClient();
  const submit = useMutation({
    mutationFn: async ({ entry, requestId }: Review) => {
      const path = "rateId" in entry ? "items" : "payments";
      return save("bills/" + bill.id + "/" + path, "POST", {
        ...entry,
        requestId,
      });
    },
    onSuccess: () => {
      reset();
      setReview(null);
    },
    onError: () => {
      void cache.invalidateQueries({ queryKey: ["rates"] });
    },
    onSettled: async () => {
      dialog.current?.close();
      await Promise.all(
        ["bills", "dashboard"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
  function open(entry: Entry, summary: string) {
    // Keep the same request ID on retries if the response was lost.
    const requestId =
      review && JSON.stringify(review.entry) === JSON.stringify(entry)
        ? review.requestId
        : crypto.randomUUID();
    setReview({ entry, summary, requestId });
    submit.reset();
    dialog.current?.showModal();
  }
  const isCharge = review && "rateId" in review.entry;
  const confirmation = (
    <dialog
      ref={dialog}
      aria-label={isCharge ? "Confirm charge" : "Confirm payment"}
      onCancel={(e) => {
        if (submit.isPending) e.preventDefault();
      }}
      className="fixed inset-0 m-auto w-[min(440px,92vw)] rounded-[28px] p-6 text-ink shadow-[0_16px_48px_-8px_rgba(5,0,56,0.12)] backdrop:bg-ink/30"
    >
      <h2 className="text-xl font-medium">
        {isCharge ? "Add this charge?" : "Record this payment?"}
      </h2>
      <p className="mt-3 text-sm text-slate">
        {bill.fullName} · {bill.uhid} · Bill #{bill.number}
      </p>
      <p className="my-4 rounded-xl bg-lavender p-4 font-medium wrap-anywhere">
        {review?.summary}
      </p>
      <p className="text-sm text-slate">
        This entry will be saved to the bill and cannot be edited.
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={submit.isPending}
          onClick={() => dialog.current?.close()}
        >
          Keep editing
        </Button>
        <Button
          type="button"
          disabled={submit.isPending || !review}
          onClick={() => {
            if (review && !submit.isPending) submit.mutate(review);
          }}
        >
          {submit.isPending
            ? "Saving…"
            : isCharge
              ? "Confirm charge"
              : "Confirm payment"}
        </Button>
      </div>
    </dialog>
  );
  return { open, confirmation, submit };
}

export function ChargeForm({ bill }: { bill: Bill }) {
  const rates = useRates();
  const [rateId, setRate] = useState("");
  const [qty, setQty] = useState("1");
  const active = rates.data?.filter((r) => r.active) ?? [];
  const rate = active.find((r) => r.id === rateId);
  const quantity = Number(qty);
  const { open, confirmation, submit } = useEntry(bill, () => {
    setQty("1");
    setRate("");
  });
  if (rates.isError)
    return (
      <div>
        <Alert message={rates.error.message} />
        <Button variant="outline" onClick={() => rates.refetch()}>
          Retry
        </Button>
      </div>
    );
  if (rates.isPending) return <p role="status">Loading rates…</p>;
  if (!active.length)
    return <Alert message="No active rates. Ask an Admin to add a rate." />;
  return (
    <form
      className="grid min-w-0 gap-3 border-t border-line pt-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (rate && !submit.isPending)
          open(
            { rateId: rate.id, quantity, expectedUnitPaise: rate.unitPaise },
            rate.description +
              " · " +
              quantity +
              " × " +
              money(rate.unitPaise) +
              " = " +
              money(quantity * rate.unitPaise),
          );
      }}
    >
      <fieldset
        disabled={submit.isPending}
        className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_104px]"
      >
        <label className={fieldStyle}>
          Charge
          <select
            className={inputStyle}
            required
            value={rate?.id ?? ""}
            onChange={(e) => {
              setRate(e.target.value);
              submit.reset();
            }}
          >
            <option value="">Choose a service or bed</option>
            {Object.entries(categoryNames).map(([key, label]) => {
              const options = active.filter((r) => r.category === key);
              return options.length ? (
                <optgroup key={key} label={label}>
                  {options.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.description} · {money(r.unitPaise)}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
          </select>
        </label>
        <label className={fieldStyle}>
          {rate?.category === "ROOM_BED" ? "Days" : "Quantity"}
          <input
            type="number"
            min="1"
            max="1000"
            required
            step="1"
            className={inputStyle}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate">
          {rate &&
          Number.isInteger(quantity) &&
          quantity > 0 &&
          quantity <= 1000
            ? "Line amount · " + money(rate.unitPaise * quantity)
            : "Select a charge to see its amount."}
        </p>
        <Button type="submit" disabled={!rate || submit.isPending}>
          <Plus size={16} />
          Add charge
        </Button>
      </div>
      {submit.error && <Alert message={submit.error.message} />}
      {submit.isSuccess && <Notice message="Charge added." />}
      {confirmation}
    </form>
  );
}
export function PaymentForm({ bill }: { bill: Bill }) {
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<PaymentInput["mode"]>("CASH");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const { open, confirmation, submit } = useEntry(bill, () => {
    setAmount("");
    setReference("");
    setError("");
  });
  return (
    <section className="grid gap-4 rounded-2xl border border-line p-5">
      <div>
        <h2 className="text-lg font-medium">Record payment</h2>
        <p className="mt-1 text-sm text-slate">Simulated payments only</p>
      </div>
      <form
        className="grid min-w-0 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const paise = parseRupees(amount);
          if (!paise || paise > bill.balancePaise) {
            setError(
              "Enter ₹0.01 to " +
                money(bill.balancePaise) +
                " with up to two decimal places.",
            );
            e.currentTarget.querySelector("input")?.focus();
            return;
          }
          if (!submit.isPending)
            open(
              {
                amountPaise: paise,
                mode,
                reference: reference.trim() || undefined,
              },
              money(paise) +
                " by " +
                modeNames[mode] +
                (reference.trim() ? " · " + reference.trim() : ""),
            );
        }}
      >
        <fieldset disabled={submit.isPending} className="grid min-w-0 gap-3">
          <label className={fieldStyle}>
            Amount (₹)
            <input
              inputMode="decimal"
              required
              placeholder="0.00"
              aria-invalid={!!error}
              className={inputStyle}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError("");
                submit.reset();
              }}
            />
          </label>
          <button
            type="button"
            className="min-h-11 cursor-pointer justify-self-start text-sm text-[#2a41b6] hover:underline"
            onClick={() => {
              setAmount(decimal(bill.balancePaise));
              setError("");
              submit.reset();
            }}
          >
            Use full balance · {money(bill.balancePaise)}
          </button>
          <label className={fieldStyle}>
            Payment mode
            <select
              className={inputStyle}
              value={mode}
              onChange={(e) => setMode(e.target.value as PaymentInput["mode"])}
            >
              {Object.entries(modeNames).map(([key, value]) => (
                <option value={key} key={key}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className={fieldStyle}>
            Reference (optional)
            <input
              maxLength={100}
              className={inputStyle}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <Button type="submit">
            {submit.isPending ? "Saving…" : "Record payment"}
          </Button>
        </fieldset>
        {(error || submit.error) && (
          <Alert message={error || submit.error?.message || ""} />
        )}
        {submit.isSuccess && <Notice message="Payment recorded." />}
        {confirmation}
      </form>
    </section>
  );
}
