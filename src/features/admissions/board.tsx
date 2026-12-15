"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Plus, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api, save } from "@/lib/api";
import {
  inputStyle,
  fieldStyle,
  Notice,
  Alert,
} from "@/features/scheduling/ui";
import { BedGrid, useBeds, WardPicker } from "./beds";
import { bedLabels, bedSchema, wardSchema, type Ward } from "./model";

export function BedBoard({ admin }: { admin: boolean }) {
  const search = useSearchParams();
  const [wardId, setWard] = useState(search.get("wardId") ?? "");
  const [status, setStatus] = useState(search.get("status") ?? "");
  const beds = useBeds();
  const wards = useQuery({
    queryKey: ["wards"],
    queryFn: async ({ signal }) =>
      (await api<{ data: Ward[] }>("wards", { signal })).data,
    staleTime: 0,
  });
  const cache = useQueryClient();
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      save("beds/" + id, "PATCH", { status }),
    onSettled: () => cache.invalidateQueries({ queryKey: ["beds"] }),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  const filtered = beds.data?.filter(
    (b) => !wardId || b.room.ward.id === wardId,
  );
  return (
    <div className="grid gap-6">
      <Link
        className="inline-flex min-h-11 items-center gap-2 text-sm text-slate hover:underline"
        href="/admissions"
      >
        <ArrowLeft size={16} />
        Inpatients
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[32px] font-medium tracking-tight">Bed board</h1>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={beds.isFetching || wards.isFetching}
            onClick={() => {
              void beds.refetch();
              void wards.refetch();
            }}
          >
            <RefreshCw size={16} />
            Refresh
          </Button>
          <Button asChild>
            <Link href="/admissions/new">
              <Plus size={16} />
              Admit patient
            </Link>
          </Button>
        </div>
      </div>
      {wards.error && <Alert message={wards.error.message} />}
      {admin && wards.data && (
        <Setup
          wards={wards.data}
          onSaved={(id) => {
            setWard(id);
            setStatus("");
          }}
        />
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <WardPicker wards={wards.data ?? []} value={wardId} change={setWard} />
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Bed status"
        >
          {Object.entries({ "": "All beds", ...bedLabels }).map(
            ([key, name]) => (
              <Button
                className="px-4 py-2"
                key={key}
                aria-pressed={status === key}
                variant={key === status ? "default" : "outline"}
                onClick={() => setStatus(key)}
              >
                {name} ·{" "}
                {filtered?.filter((b) => !key || b.status === key).length ??
                  "–"}
              </Button>
            ),
          )}
        </div>
      </div>
      {update.error && <Alert message={update.error.message} />}
      {update.isSuccess && <Notice message="Bed status updated." />}
      <BedGrid
        query={beds}
        wardId={wardId}
        status={status}
        manage={
          admin ? (id, status) => update.mutate({ id, status }) : undefined
        }
        busy={update.isPending}
      />
    </div>
  );
}

function Setup({
  wards,
  onSaved,
}: {
  wards: Ward[];
  onSaved: (id: string) => void;
}) {
  const cache = useQueryClient();
  const add = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const values = Object.fromEntries(new FormData(form));
      if ("rooms" in values) {
        const parsed = wardSchema.safeParse({
          name: values.name,
          rooms: String(values.rooms).split(","),
        });
        if (!parsed.success)
          throw new Error(
            "Enter a ward name and 1–50 unique room numbers of up to 24 characters each.",
          );
        const ward = await save<Ward>("wards", "POST", parsed.data);
        return {
          wardId: ward.id,
          message: "Ward created. Add a bed to one of its rooms.",
        };
      }
      const parsed = bedSchema.safeParse(values);
      if (!parsed.success)
        throw new Error("Choose a room and enter a bed number and type.");
      const bed = await save<{ room: { ward: { id: string } } }>(
        "beds",
        "POST",
        parsed.data,
      );
      return { wardId: bed.room.ward.id, message: "Bed added." };
    },
    onSuccess: async (result, form) => {
      form.reset();
      await Promise.all(
        ["wards", "beds", "dashboard"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
      onSaved(result.wardId);
    },
  });
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    add.mutate(e.currentTarget);
  };
  return (
    <details className="rounded-2xl border border-line p-4">
      <summary className="cursor-pointer text-sm font-medium">
        Add a ward or bed
      </summary>
      <div className="mt-5 grid gap-4">
        <form
          onSubmit={submit}
          className="grid items-end gap-4 md:grid-cols-[1fr_2fr_auto]"
        >
          <label className={fieldStyle}>
            Ward name
            <input required maxLength={80} className={inputStyle} name="name" />
          </label>
          <label className={fieldStyle}>
            Room numbers, separated by commas
            <input
              required
              className={inputStyle}
              name="rooms"
              placeholder="401, 402, 403"
            />
          </label>
          <Button disabled={add.isPending}>Add ward</Button>
        </form>
        <form
          onSubmit={submit}
          className="grid items-end gap-4 md:grid-cols-[1fr_1fr_1fr_auto]"
        >
          <label className={fieldStyle}>
            Ward and room
            <select
              required
              name="roomId"
              className={inputStyle}
              defaultValue=""
            >
              <option value="">Select room</option>
              {wards.flatMap((w) =>
                w.rooms.map((r) => (
                  <option value={r.id} key={r.id}>
                    {w.name} · {r.number}
                  </option>
                )),
              )}
            </select>
          </label>
          <label className={fieldStyle}>
            Bed number
            <input
              required
              maxLength={24}
              name="number"
              className={inputStyle}
            />
          </label>
          <label className={fieldStyle}>
            Bed type
            <input required maxLength={60} name="type" className={inputStyle} />
          </label>
          <Button disabled={add.isPending}>Add bed</Button>
        </form>
        {add.error && <Alert message={add.error.message} />}
        {add.isSuccess && <Notice message={add.data.message} />}
      </div>
    </details>
  );
}
