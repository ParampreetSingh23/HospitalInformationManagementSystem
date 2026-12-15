"use client";

import { useRef, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardList, LoaderCircle, Pill, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { save } from "@/lib/api";
import { Alert, fieldStyle, inputStyle } from "@/features/scheduling/ui";
import type { Visit } from "@/features/scheduling/model";
import {
  clinicalFields,
  medicineFields,
  consultationSchema,
  maxItems,
  type ConsultationInput,
  type ConsultationRecord,
} from "./model";

type Props = { visit: Visit; onComplete: (record: ConsultationRecord) => void };
const control = inputStyle + " aria-invalid:border-coral";
function FieldError({ message, id }: { message?: string; id: string }) {
  return message ? (
    <span role="alert" id={id} className="text-sm font-normal text-coral">
      {message}
    </span>
  ) : null;
}

export function ConsultationForm({ visit, onComplete }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<ConsultationInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");
  const {
    control: form,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(consultationSchema),
    defaultValues: { prescription: [] },
  });
  const { fields, append, remove } = useFieldArray({
    control: form,
    name: "prescription",
  });
  function review(values: ConsultationInput) {
    setFailure("");
    setPending(values);
    dialog.current?.showModal();
  }
  async function submit() {
    if (!pending || saving) return;
    setSaving(true);
    try {
      const saved = await save<ConsultationRecord>(
        "appointments/" + visit.id + "/consultation",
        "POST",
        pending,
      );
      dialog.current?.close();
      onComplete(saved);
    } catch (error) {
      dialog.current?.close();
      setFailure(
        error instanceof Error
          ? error.message
          : "Unable to save this visit. Try again.",
      );
      setSaving(false);
    }
  }
  return (
    <form
      noValidate
      autoComplete="off"
      className="min-w-0 space-y-5"
      onSubmit={(event) => handleSubmit(review)(event)}
    >
      <section className="rounded-2xl border border-line p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <ClipboardList size={20} />
          Visit details
        </h2>
        <p className="mt-1 text-sm text-slate">
          All four fields are required. Use fictional information only.
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {(Object.keys(clinicalFields) as (keyof typeof clinicalFields)[]).map(
            (name) => {
              const { label, limit } = clinicalFields[name];
              return (
                <label key={name} className={fieldStyle}>
                  {label}
                  <textarea
                    required
                    rows={name === "notes" || name === "advice" ? 4 : 3}
                    maxLength={limit}
                    className={control}
                    aria-invalid={!!errors[name]}
                    aria-describedby={
                      errors[name] ? name + "-error" : undefined
                    }
                    {...register(name)}
                  />
                  <FieldError
                    id={name + "-error"}
                    message={errors[name]?.message}
                  />
                </label>
              );
            },
          )}
        </div>
      </section>
      <section className="rounded-2xl border border-line p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Pill size={20} />
            Prescription
          </h2>
          <Button
            type="button"
            variant="outline"
            className="px-4 py-2"
            disabled={fields.length >= maxItems}
            onClick={() =>
              append({ medicine: "", dose: "", frequency: "", duration: "" })
            }
          >
            <Plus size={16} />
            Add item
          </Button>
        </div>
        {!fields.length && (
          <p className="mt-2 text-sm text-slate">
            Optional. Add an item to record a demo prescription.
          </p>
        )}
        {fields.map((row, index) => (
          <fieldset
            key={row.id}
            className="mt-4 min-w-0 rounded-xl bg-surface p-4"
          >
            <legend className="sr-only">Prescription item {index + 1}</legend>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium">Item {index + 1}</span>
              <Button
                type="button"
                variant="ghost"
                aria-label={"Remove item " + (index + 1)}
                className="px-3"
                onClick={() => {
                  if (
                    window.confirm(
                      "Remove prescription item " + (index + 1) + "?",
                    )
                  )
                    remove(index);
                }}
              >
                <Trash2 size={16} />
                Remove
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                Object.keys(medicineFields) as (keyof typeof medicineFields)[]
              ).map((name) => {
                const field = medicineFields[name];
                const error = errors.prescription?.[index]?.[name]?.message;
                const id = name + "-" + row.id;
                return (
                  <label className={fieldStyle} key={name}>
                    {field.label}
                    <input
                      className={control}
                      required
                      maxLength={field.limit}
                      aria-invalid={!!error}
                      aria-describedby={error ? id : undefined}
                      {...register(`prescription.${index}.${name}`)}
                    />
                    <FieldError message={error} id={id} />
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </section>
      {failure && <Alert message={failure} />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate">Completed visits are read-only.</p>
        <Button className="max-[479px]:w-full" type="submit" disabled={saving}>
          Complete visit
        </Button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="confirmation-heading"
        aria-describedby="confirmation-message"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[20px] bg-white p-6 text-ink shadow-xl backdrop:bg-ink/35"
        onCancel={(e) => {
          if (saving) e.preventDefault();
        }}
      >
        <h2 className="text-[22px] font-medium" id="confirmation-heading">
          Complete this visit?
        </h2>
        <p className="mt-3 font-medium wrap-anywhere">
          {visit.patient.fullName} · {visit.patient.uhid}
        </p>
        <p className="mt-1 text-sm text-slate">
          {visit.doctor.name} · {visit.department}
        </p>
        <p id="confirmation-message" className="mt-4 text-sm">
          This saves your notes and {fields.length} prescription{" "}
          {fields.length === 1 ? "item" : "items"}. The completed record cannot
          be edited.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => dialog.current?.close()}
          >
            Keep editing
          </Button>
          <Button type="button" disabled={saving} onClick={submit}>
            {saving ? (
              <>
                <LoaderCircle className="animate-spin" size={16} />
                Saving…
              </>
            ) : (
              "Save and complete"
            )}
          </Button>
        </div>
      </dialog>
    </form>
  );
}
