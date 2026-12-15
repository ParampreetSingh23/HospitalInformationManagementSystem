"use client";
import { useQuery } from "@tanstack/react-query";
import { BedDouble, Check } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Alert, inputStyle, fieldStyle } from "@/features/scheduling/ui";
import { Badge } from "./badge";
import { bedLabels, operational, type BedRow, type Ward } from "./model";

export function useBeds() {
  return useQuery({
    queryKey: ["beds"],
    queryFn: async ({ signal }) =>
      (await api<{ data: BedRow[] }>("beds", { signal })).data,
    staleTime: 0,
  });
}
export function WardPicker({
  wards,
  value,
  change,
}: {
  wards: Pick<Ward, "id" | "name">[];
  value: string;
  change: (id: string) => void;
}) {
  return (
    <label className={fieldStyle}>
      Ward
      <select
        className={inputStyle}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">All wards</option>
        {wards.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </select>
    </label>
  );
}
type GridProps = {
  query: ReturnType<typeof useBeds>;
  wardId: string;
  status?: string;
  choice?: { id: string; select: (id: string) => void };
  manage?: (id: string, status: string) => void;
  busy?: boolean;
};
export function BedGrid({
  query,
  wardId,
  status,
  choice,
  manage,
  busy,
}: GridProps) {
  if (query.isError)
    return (
      <div>
        <Alert message={query.error.message} />
        <Button type="button" variant="outline" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  if (!query.data) return <p role="status">Loading beds…</p>;
  const rooms = new Map<string, BedRow[]>();
  for (const b of query.data) {
    if (
      (wardId && wardId !== b.room.ward.id) ||
      (status && status !== b.status)
    )
      continue;
    if (!rooms.has(b.room.id)) rooms.set(b.room.id, []);
    rooms.get(b.room.id)!.push(b);
  }
  if (!rooms.size)
    return (
      <p className="rounded-2xl border border-line p-6 text-sm">
        No beds match this selection.
      </p>
    );
  return (
    <div className="grid gap-6">
      {Array.from(rooms, ([id, beds]) => (
        <section key={id}>
          <h3 className="mb-3 text-sm font-medium wrap-anywhere">
            {beds[0].room.ward.name} · Room {beds[0].room.number}
          </h3>
          <div
            className={
              "grid gap-3 " +
              (choice
                ? "grid-cols-[repeat(auto-fit,minmax(min(135px,100%),1fr))]"
                : "sm:grid-cols-2 lg:grid-cols-4")
            }
          >
            {beds.map((b) => {
              const selected = choice?.id === b.id;
              const content = (
                <>
                  <span className="flex items-center gap-2 font-medium">
                    <BedDouble size={18} /> {b.number}
                    {selected && <Check size={16} />}
                  </span>
                  <span className="text-sm text-slate">{b.type}</span>
                  <Badge status={b.status} />
                </>
              );
              const base =
                "flex min-w-0 flex-col items-start justify-center gap-2 rounded-2xl border p-4 wrap-anywhere ";
              if (choice)
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={b.status !== "AVAILABLE" || busy}
                    onClick={() => choice.select(b.id)}
                    className={
                      base +
                      "cursor-pointer text-left hover:border-ink disabled:cursor-not-allowed disabled:border-line disabled:bg-surface " +
                      (selected
                        ? "border-ink bg-teal ring-1 ring-ink"
                        : "border-strong")
                    }
                  >
                    {content}
                  </button>
                );
              const stay = b.admissions[0];
              return (
                <div key={b.id} className={base + "border-line"}>
                  {content}
                  {stay ? (
                    <Button className="mt-1 w-full" asChild variant="outline">
                      <Link href={"/admissions/" + stay.id}>
                        View IP-{stay.number}
                      </Link>
                    </Button>
                  ) : (
                    manage &&
                    b.status !== "OCCUPIED" && (
                      <select
                        disabled={busy}
                        className={inputStyle + " mt-1"}
                        aria-label={"Change status of bed " + b.number}
                        value=""
                        onChange={(e) => manage(b.id, e.target.value)}
                      >
                        <option value="" disabled>
                          Change status
                        </option>
                        {operational
                          .filter((v) => v !== b.status)
                          .map((v) => (
                            <option key={v} value={v}>
                              {bedLabels[v]}
                            </option>
                          ))}
                      </select>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
