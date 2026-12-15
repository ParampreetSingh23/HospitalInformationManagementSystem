"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Alert,
  Notice,
  fieldStyle,
  inputStyle,
} from "@/features/scheduling/ui";
import { api, save } from "@/lib/api";
import {
  decimal,
  money,
  parseRupees,
  categoryNames,
  rateInput,
  type Rate,
} from "./model";

export function useRates(enabled = true) {
  return useQuery({
    queryKey: ["rates"],
    enabled,
    staleTime: 0,
    queryFn: async ({ signal }) =>
      (await api<{ data: Rate[] }>("rates", { signal })).data,
  });
}
export function Rates() {
  const rates = useRates();
  const cache = useQueryClient();
  const [editing, setEditing] = useState<Rate | null>(null);
  const mutation = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const values = Object.fromEntries(new FormData(form));
      const unitPaise = parseRupees(String(values.price));
      if (!unitPaise)
        throw new Error(
          "Enter a positive rupee amount with up to two decimal places.",
        );
      if (editing)
        return save<Rate>("rates/" + editing.id, "PATCH", {
          unitPaise,
          active: values.active === "on",
        });
      const input = rateInput.safeParse({
        category: values.category,
        description: values.description,
        unitPaise,
      });
      if (!input.success) throw new Error("Enter a category and description.");
      return save<Rate>("rates", "POST", input.data);
    },
    onSuccess: async (_, form) => {
      await cache.invalidateQueries({ queryKey: ["rates"] });
      form.reset();
      setEditing(null);
      return;
    },
  });
  function edit(rate: Rate | null) {
    mutation.reset();
    setEditing(rate);
    window.scrollTo(0, 0);
  }
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <Link
        href="/bills"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-slate"
      >
        <ArrowLeft size={16} />
        Billing
      </Link>
      <div>
        <h1 className="text-[28px] font-medium tracking-tight">Charge rates</h1>
        <p className="mt-1 text-sm text-slate">
          Price changes apply to new charges. Existing bill items keep their
          original rates.
        </p>
      </div>
      <form
        key={editing?.id ?? "add"}
        className="grid gap-4 rounded-2xl border border-line p-5"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate(e.currentTarget);
        }}
      >
        <h2 className="text-lg font-medium wrap-anywhere">
          {editing ? "Edit " + editing.description : "New rate"}
        </h2>
        <fieldset
          disabled={mutation.isPending}
          className="flex min-w-0 flex-wrap items-end gap-4"
        >
          {editing ? (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                name="active"
                type="checkbox"
                className="size-5 accent-ink"
                defaultChecked={editing.active}
              />
              Active
            </label>
          ) : (
            <>
              <label className={fieldStyle + " flex-1 basis-40"}>
                Category
                <select name="category" className={inputStyle}>
                  {Object.entries(categoryNames).map(([key, value]) => (
                    <option key={key} value={key}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label className={fieldStyle + " flex-1 basis-52"}>
                Description
                <input
                  required
                  maxLength={120}
                  name="description"
                  className={inputStyle}
                />
              </label>
            </>
          )}
          <label className={fieldStyle + " flex-1 basis-36"}>
            Unit price (₹)
            <input
              name="price"
              inputMode="decimal"
              required
              defaultValue={editing ? decimal(editing.unitPaise) : ""}
              className={inputStyle}
            />
          </label>
          {editing && (
            <Button type="button" variant="outline" onClick={() => edit(null)}>
              Cancel
            </Button>
          )}
          <Button type="submit">
            {mutation.isPending ? (
              "Saving…"
            ) : editing ? (
              "Save changes"
            ) : (
              <>
                <Plus size={16} />
                Add rate
              </>
            )}
          </Button>
        </fieldset>
        {mutation.isError && <Alert message={mutation.error.message} />}
        {mutation.isSuccess && <Notice message="Rate saved." />}
      </form>
      {rates.isError ? (
        <div>
          <Alert message={rates.error.message} />
          <Button variant="outline" onClick={() => rates.refetch()}>
            Retry
          </Button>
        </div>
      ) : rates.isPending ? (
        <p role="status">Loading rates…</p>
      ) : !rates.data.length ? (
        <p>No rates yet. Add one above.</p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line text-sm">
          {rates.data.map((rate) => (
            <li key={rate.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1 basis-48 wrap-anywhere">
                <p className="font-medium">{rate.description}</p>
                <p className="mt-1 text-slate">
                  {categoryNames[rate.category]} ·{" "}
                  {rate.active ? "Active" : "Inactive"}
                </p>
              </div>
              <p className="font-medium tabular-nums">
                {money(rate.unitPaise)}
              </p>
              <Button
                variant="outline"
                className="px-4 py-2"
                aria-label={"Edit " + rate.description}
                disabled={mutation.isPending}
                onClick={() => edit(rate)}
              >
                Edit
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
