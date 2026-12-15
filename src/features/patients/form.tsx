"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ContactRound, UserRound, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  genderLabels,
  patientSchema,
  type PatientInput,
  type PatientProfile,
} from "./model";

type Props = {
  today: string;
  patient?: PatientProfile;
  onCancel?: () => void;
  onSaved?: (patient: PatientProfile) => void;
};
const control =
  "block min-h-11 w-full min-w-0 rounded-lg border border-steel bg-white px-3 py-2.5 text-base font-normal text-ink aria-invalid:border-coral";
const labelByField: Record<keyof PatientInput, string> = {
  fullName: "Full name",
  dateOfBirth: "Date of birth",
  gender: "Gender",
  phone: "Phone number",
  address: "Address",
  emergencyName: "Contact name",
  emergencyPhone: "Emergency phone",
};

export function PatientForm({ today, patient, onCancel, onSaved }: Props) {
  const search = useSearchParams();
  const back = search.size ? "/patients?" + search : "/patients";
  const router = useRouter();
  const queries = useQueryClient();
  const [conflict, setConflict] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitSuccessful },
    setError,
  } = useForm<PatientInput>({
    resolver: zodResolver(patientSchema),
    defaultValues: patient && {
      fullName: patient.fullName,
      dateOfBirth: patient.dateOfBirth,
      gender: patient.gender,
      phone: patient.phone,
      address: patient.address,
      emergencyName: patient.emergencyName,
      emergencyPhone: patient.emergencyPhone,
    },
  });
  const saving = isSubmitting || isSubmitSuccessful;
  const field = (name: keyof PatientInput, wide = false) => {
    const error = errors[name]?.message;
    const props = {
      id: name,
      className: control,
      required: true,
      "aria-invalid": !!error,
      "aria-describedby": error ? name + "-error" : undefined,
      ...register(name),
    };
    const isPhone = name === "phone" || name === "emergencyPhone";
    return (
      <div className={wide ? "min-w-0 sm:col-span-2" : "min-w-0"}>
        <label className="mb-2 block text-sm font-medium" htmlFor={name}>
          {labelByField[name]}
        </label>
        {name === "gender" ? (
          <select {...props} defaultValue={patient?.gender ?? ""}>
            <option value="" disabled>
              Select gender
            </option>
            {Object.entries(genderLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ) : name === "address" ? (
          <textarea {...props} rows={2} maxLength={500} />
        ) : name === "dateOfBirth" ? (
          <input {...props} type="date" min="1900-01-01" max={today} />
        ) : (
          <input
            {...props}
            type={isPhone ? "tel" : "text"}
            maxLength={isPhone ? 40 : 120}
          />
        )}
        {error && (
          <p
            id={name + "-error"}
            role="alert"
            className="mt-1 text-sm text-coral"
          >
            {error}
          </p>
        )}
      </div>
    );
  };

  async function submit(values: PatientInput) {
    try {
      const response = await fetch(
        patient ? "/api/patients/" + patient.id : "/api/patients",
        {
          method: patient ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            ...(patient && { "If-Match": '"' + patient.updatedAt + '"' }),
          },
          body: JSON.stringify(values),
        },
      );
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) setConflict(true);
        for (const field of Object.keys(
          labelByField,
        ) as (keyof PatientInput)[]) {
          const message = result.error?.fields?.[field]?.[0];
          if (message) setError(field, { message });
        }
        setError("root", {
          message: result.error?.message ?? "Unable to save this patient.",
        });
        return;
      }
      const saved: PatientProfile = result.data;
      await queries.invalidateQueries({ queryKey: ["patients"] });
      if (onSaved) onSaved(saved);
      else {
        const params = new URLSearchParams(search);
        params.set("registered", "1");
        router.replace("/patients/" + saved.id + "?" + params);
      }
    } catch {
      setError("root", {
        message:
          "Unable to confirm the save. Check the patient list before trying again.",
      });
    }
  }
  return (
    <section className="mx-auto max-w-3xl">
      {patient ? (
        <button
          onClick={onCancel}
          className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate hover:underline"
        >
          <ArrowLeft size={16} />
          Back to profile
        </button>
      ) : (
        <Link
          href={back}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
        >
          <ArrowLeft size={16} />
          Patients
        </Link>
      )}
      <h1 className="mt-2 text-[28px] font-medium tracking-tight">
        {patient ? "Edit patient" : "Register patient"}
      </h1>
      <p className="mt-1 text-sm text-slate">
        {patient
          ? patient.fullName + " · " + patient.uhid
          : "A unique UHID will be assigned on registration."}{" "}
        All fields are required.
      </p>
      <form
        autoComplete="off"
        noValidate
        onSubmit={handleSubmit(submit)}
        className="mt-6 space-y-5"
      >
        <fieldset className="min-w-0 rounded-2xl border border-line p-4 sm:p-6">
          <legend className="sr-only">Patient details</legend>
          <h2
            aria-hidden
            className="mb-5 flex items-center gap-3 text-lg font-medium"
          >
            <span className="rounded-xl bg-lavender p-2.5">
              <UserRound size={19} />
            </span>
            Patient details
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {field("fullName")}
            {field("phone")}
            {field("dateOfBirth")}
            {field("gender")}
            {field("address", true)}
          </div>
        </fieldset>
        <fieldset className="min-w-0 rounded-2xl border border-line p-4 sm:p-6">
          <legend className="sr-only">Emergency contact</legend>
          <h2
            aria-hidden
            className="mb-5 flex items-center gap-3 text-lg font-medium"
          >
            <span className="rounded-xl bg-rose p-2.5">
              <ContactRound size={19} />
            </span>
            Emergency contact
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {field("emergencyName")}
            {field("emergencyPhone")}
          </div>
        </fieldset>
        {errors.root && (
          <p
            role="alert"
            className="rounded-lg bg-[#fbd4d4] p-4 text-sm text-coral"
          >
            {errors.root.message}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          {patient ? (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          ) : (
            <Button variant="outline" asChild>
              <Link href={back}>Cancel</Link>
            </Button>
          )}
          {conflict ? (
            <Button type="button" onClick={() => window.location.reload()}>
              Reload profile
            </Button>
          ) : (
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" />
                  Saving…
                </>
              ) : patient ? (
                "Save changes"
              ) : (
                "Register patient"
              )}
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
