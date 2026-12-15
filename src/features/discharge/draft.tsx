"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { inputStyle, fieldStyle, Alert } from "@/features/scheduling/ui";
import { localMinute } from "@/features/admissions/model";
import { save } from "@/lib/api";
import { draftSchema, notes, type RecordData } from "./model";

type Props = {
  path: string;
  admittedAt: string;
  now: string;
  draft: RecordData | null;
  onSaved: (record: RecordData) => void;
  cancel: () => void;
};
export function DraftForm({
  path,
  admittedAt,
  now,
  draft,
  onSaved,
  cancel,
}: Props) {
  const [error, setError] = useState("");
  const min = localMinute(new Date(admittedAt));
  const initial = draft ? localMinute(new Date(draft.dischargeAt)) : now;
  const mutation = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      save<RecordData>(path, "PUT", data),
    onSuccess: onSaved,
  });
  return (
    <form
      className="grid min-w-0 gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        // Preserve exact instants on edits. For same-minute stays, the earliest
        // possible time in the selected minute is the admission instant itself.
        const time = String(values.dischargeAt);
        const dischargeAt =
          draft && time === initial
            ? draft.dischargeAt
            : time === min
              ? admittedAt
              : time + ":00+05:30";
        const parsed = draftSchema.safeParse({
          ...values,
          version: draft?.version ?? 0,
          dischargeAt,
        });
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          setError(issue.message);
          const input = e.currentTarget.elements.namedItem(
            String(issue.path[0]),
          );
          if (input instanceof HTMLElement) input.focus();
          return;
        }
        setError("");
        mutation.mutate(parsed.data);
      }}
    >
      <fieldset className="grid min-w-0 gap-4" disabled={mutation.isPending}>
        <label className={fieldStyle}>
          Discharge time (IST)
          <input
            className={inputStyle}
            name="dischargeAt"
            type="datetime-local"
            required
            min={min}
            defaultValue={initial}
          />
        </label>
        {notes.map(([key, label, limit, rows]) => (
          <label key={key} className={fieldStyle}>
            {label}
            <textarea
              rows={rows}
              className={inputStyle}
              name={key}
              maxLength={limit}
              required
              defaultValue={draft?.[key] ?? ""}
            />
          </label>
        ))}
        <p className="text-sm text-slate">
          Save the draft before leaving this page. The bed stays occupied until
          final discharge.
        </p>
        {(error || mutation.error) && (
          <Alert message={error || mutation.error?.message || ""} />
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {draft && (
            <Button type="button" variant="outline" onClick={cancel}>
              Cancel edits
            </Button>
          )}
          <Button type="submit">
            {mutation.isPending ? "Saving…" : "Save discharge draft"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
export function Summary({ record }: { record: RecordData }) {
  return (
    <dl className="grid gap-5 text-sm">
      {notes.map(([key, label]) => (
        <div key={key}>
          <dt className="mb-1 font-medium text-slate">{label}</dt>
          <dd className="whitespace-pre-wrap">{record[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
