"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Stethoscope, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { save } from "@/lib/api";
import {
  doctorSchema,
  clockTime,
  weekdays,
  type DoctorProfile,
  type Hours,
} from "./model";
import { Alert, Notice, inputStyle, fieldStyle } from "./ui";

const dayOrder = [1, 2, 3, 4, 5, 6, 0];
const standard = (weekday: number): Hours => ({
  weekday,
  startMinute: 540,
  endMinute: 1020,
});
const times = Array.from({ length: 49 }, (_, i) => i * 30);

function DoctorEditor({
  doctor,
  cancel,
  done,
}: {
  doctor: DoctorProfile | null;
  cancel: () => void;
  done: (value: DoctorProfile) => void;
}) {
  const [hours, setHours] = useState(
    doctor?.availability ?? dayOrder.slice(0, 5).map(standard),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function change(i: number, patch: Partial<Hours>) {
    setHours((list) =>
      list.map((entry, index) =>
        index === i ? { ...entry, ...patch } : entry,
      ),
    );
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = doctorSchema.safeParse({
      ...Object.fromEntries(form),
      active: form.has("active"),
      availability: hours,
    });
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    if (
      doctor?.active &&
      !result.data.active &&
      !window.confirm(
        "Deactivate " + doctor.name + " and stop accepting new appointments?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const saved = await save<DoctorProfile>(
        doctor ? "doctors/" + doctor.id : "doctors",
        doctor ? "PATCH" : "POST",
        result.data,
      );
      done(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save doctor.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-[28px] font-medium tracking-tight">
        {doctor ? "Edit doctor" : "Add doctor"}
      </h1>
      <div className="grid gap-4 rounded-2xl border border-line p-5 sm:grid-cols-2">
        <label className={fieldStyle + " sm:col-span-2"}>
          Doctor name
          <input
            className={inputStyle}
            name="name"
            required
            maxLength={100}
            defaultValue={doctor?.name}
          />
        </label>
        <label className={fieldStyle}>
          Department
          <input
            className={inputStyle}
            name="department"
            required
            maxLength={100}
            defaultValue={doctor?.department}
          />
        </label>
        <label className={fieldStyle}>
          Speciality
          <input
            className={inputStyle}
            name="speciality"
            required
            maxLength={100}
            defaultValue={doctor?.speciality}
          />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
          <input
            name="active"
            type="checkbox"
            className="size-5 accent-ink"
            defaultChecked={doctor?.active ?? true}
          />
          Active for new appointments
        </label>
      </div>
      <section className="rounded-2xl border border-line p-4 sm:p-6">
        <h2 className="text-lg font-medium">Weekly availability</h2>
        <p className="mt-1 mb-4 text-sm text-slate">
          30-minute slots in IST. Changes apply to new bookings.
        </p>
        {dayOrder.map((day) => (
          <div
            className="flex flex-wrap items-start gap-2 border-t border-line py-3"
            key={day}
          >
            <span className="w-24 pt-3 text-sm font-medium">
              {weekdays[day]}
            </span>
            <div className="min-w-0 flex-1 basis-56 space-y-2">
              {!hours.some((h) => h.weekday === day) && (
                <span className="block py-3 text-sm text-steel">Off</span>
              )}
              {hours.map(
                (h, i) =>
                  h.weekday === day && (
                    <div key={i} className="flex items-center gap-2">
                      <select
                        aria-label={weekdays[day] + " start"}
                        value={h.startMinute}
                        className={inputStyle}
                        onChange={(e) =>
                          change(i, { startMinute: Number(e.target.value) })
                        }
                      >
                        {times.slice(0, -1).map((t) => (
                          <option key={t} value={t}>
                            {clockTime(t)}
                          </option>
                        ))}
                      </select>
                      <span>–</span>
                      <select
                        aria-label={weekdays[day] + " end"}
                        value={h.endMinute}
                        className={inputStyle}
                        onChange={(e) =>
                          change(i, { endMinute: Number(e.target.value) })
                        }
                      >
                        {times.slice(1).map((t) => (
                          <option key={t} value={t}>
                            {clockTime(t)}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="ghost"
                        className="px-3"
                        aria-label={"Remove " + weekdays[day] + " hours"}
                        onClick={() =>
                          setHours(hours.filter((_, j) => j !== i))
                        }
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  ),
              )}
            </div>
            <Button
              variant="outline"
              type="button"
              className="px-3"
              aria-label={"Add " + weekdays[day] + " hours"}
              onClick={() => setHours([...hours, standard(day)])}
            >
              <Plus size={16} />
            </Button>
          </div>
        ))}
      </section>
      {error && <Alert message={error} />}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={cancel}>
          Cancel
        </Button>
        <Button disabled={busy}>{busy ? "Saving…" : "Save doctor"}</Button>
      </div>
    </form>
  );
}

function scheduleSummary(hours: Hours[]) {
  const groups = new Map<string, string[]>();
  for (const day of dayOrder) {
    const label = hours
      .filter((h) => h.weekday === day)
      .map((h) => clockTime(h.startMinute) + "–" + clockTime(h.endMinute))
      .join(", ");
    if (label)
      groups.set(label, [
        ...(groups.get(label) ?? []),
        weekdays[day].slice(0, 3),
      ]);
  }
  return [...groups.entries()].map(([label, days]) => (
    <p key={label} className="flex flex-wrap justify-between gap-1 text-sm">
      <span className="text-slate">
        {days.length === 7 ? "Every day" : days.join(", ")}
      </span>
      <span className="tabular-nums">{label} IST</span>
    </p>
  ));
}
export function DoctorDirectory({
  initial,
  role,
}: {
  initial: DoctorProfile[];
  role: string;
}) {
  const [editing, setEditing] = useState<DoctorProfile | null | undefined>();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const router = useRouter();
  const cache = useQueryClient();
  const doctors = initial.filter((d) =>
    [d.name, d.department, d.speciality]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function edit(doctor: DoctorProfile | null) {
    setEditing(doctor);
    setNotice("");
    window.scrollTo(0, 0);
  }
  if (editing !== undefined)
    return (
      <DoctorEditor
        doctor={editing}
        cancel={() => setEditing(undefined)}
        done={(saved) => {
          router.refresh();
          void cache.invalidateQueries({ queryKey: ["slots"] });
          setEditing(undefined);
          setQuery("");
          setNotice(saved.name + " saved.");
          window.scrollTo(0, 0);
        }}
      />
    );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[28px] font-medium tracking-tight">
          {role === "DOCTOR" ? "My schedule" : "Doctors"}
        </h1>
        {role === "ADMIN" && (
          <Button onClick={() => edit(null)}>
            <Plus size={17} />
            Add doctor
          </Button>
        )}
      </div>
      {notice && <Notice message={notice} />}
      {role !== "DOCTOR" && (
        <input
          aria-label="Search doctors"
          type="search"
          placeholder="Search doctor, department or speciality"
          className={inputStyle + " max-w-sm"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {!doctors.length && <p>No matching doctors.</p>}
      <div className="grid gap-5 md:grid-cols-2">
        {doctors.map((d) => (
          <article
            key={d.id}
            className="min-w-0 space-y-5 rounded-2xl border border-line p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl bg-lavender p-3">
                <Stethoscope size={22} />
              </div>
              <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
                <h2 className="text-lg font-medium">{d.name}</h2>
                <p className="text-sm text-slate">
                  {d.department}
                  {d.department !== d.speciality ? " · " + d.speciality : ""}
                </p>
              </div>
              {role === "ADMIN" && (
                <Button
                  onClick={() => edit(d)}
                  variant="outline"
                  className="px-4 py-2"
                  aria-label={"Edit " + d.name}
                >
                  <Pencil size={15} />
                  Edit
                </Button>
              )}
            </div>
            <div className="space-y-2 border-t border-line pt-4">
              {scheduleSummary(d.availability)}
            </div>
            <span
              className={
                "inline-flex rounded-full px-3 py-1 text-[13px] font-semibold " +
                (d.active ? "bg-teal text-[#187574]" : "bg-surface text-slate")
              }
            >
              {d.active ? "Active" : "Inactive"}
            </span>
          </article>
        ))}
      </div>
    </div>
  );
}
