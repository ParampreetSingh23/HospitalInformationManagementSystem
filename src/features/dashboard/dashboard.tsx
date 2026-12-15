"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  IndianRupee,
  RefreshCw,
  UserPlus,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { money } from "@/features/billing/model";
import { PatientAvatar } from "@/features/patients/avatar";
import { displayDate } from "@/features/patients/model";
import { visitTime } from "@/features/scheduling/model";
import { StatusBadge, Alert } from "@/features/scheduling/ui";
import { Badge } from "@/features/admissions/badge";
import type { DashboardData } from "./service";

type CardProps = {
  icon: LucideIcon;
  title: string;
  value: string | number;
  detail: string;
  href: string;
  tint: string;
};
function Card({ icon: Icon, title, value, detail, href, tint }: CardProps) {
  return (
    <Link
      href={href}
      className={
        "flex min-w-0 flex-col gap-4 rounded-[24px] p-5 transition-shadow hover:ring-1 hover:ring-strong " +
        tint
      }
    >
      <div className="flex items-center justify-between">
        <Icon size={22} strokeWidth={1.8} />
        <ArrowUpRight size={16} />
      </div>
      <div className="mt-auto">
        <p className="text-sm font-medium">{title}</p>
        <p
          className={
            "my-1 font-medium tracking-tight tabular-nums wrap-anywhere " +
            (String(value).length > 10
              ? "text-xl"
              : "text-[28px] sm:text-[30px]")
          }
        >
          {value}
        </p>
        <p className="text-[13px] text-slate">{detail}</p>
      </div>
    </Link>
  );
}

function Metrics({ data: d }: { data: DashboardData }) {
  const date = "/appointments?date=" + d.date;
  const assigned = d.scope === "assigned";
  return (
    <section
      aria-label="Daily summary"
      className={
        "grid grid-cols-2 gap-3 sm:gap-4 " +
        (assigned ? "lg:grid-cols-4" : "md:grid-cols-3 xl:grid-cols-5")
      }
    >
      {!assigned && (
        <Card
          title="Total patients"
          icon={UsersRound}
          tint="bg-lavender"
          href="/patients"
          value={d.patients}
          detail="Registered patients"
        />
      )}
      <Card
        title="Today’s appointments"
        icon={CalendarDays}
        tint="bg-cream"
        href={date + (assigned ? "" : "&status=NON_CANCELLED")}
        value={d.appointments}
        detail={assigned ? "Assigned to you" : d.checkedIn + " checked in"}
      />
      {assigned ? (
        <>
          <Card
            title="Checked in"
            icon={Clock3}
            tint="bg-rose"
            href={date + "&status=CHECKED_IN"}
            value={d.checkedIn}
            detail="Awaiting consultation"
          />
          <Card
            title="Completed visits"
            icon={ClipboardCheck}
            tint="bg-teal"
            href={date + "&status=COMPLETED"}
            value={d.completed}
            detail="Today’s consultations"
          />
        </>
      ) : (
        <Card
          title="Beds occupied"
          icon={BedDouble}
          tint="bg-teal"
          href="/admissions/beds"
          value={d.occupied}
          detail={d.available + " beds available"}
        />
      )}
      <Card
        title={assigned ? "My inpatients" : "Active admissions"}
        icon={ClipboardList}
        tint={assigned ? "bg-lavender" : "bg-rose"}
        href="/admissions"
        value={d.admissions}
        detail={d.pendingDischarge + " pending discharge"}
      />
      {!assigned && (
        <div className="col-span-2 grid min-w-0 xl:col-span-1">
          <Card
            title="Pending dues"
            icon={IndianRupee}
            tint="bg-[#ffe6cd]"
            href="/bills?status=OUTSTANDING"
            value={money(d.pendingPaise)}
            detail="Across open bills"
          />
        </div>
      )}
    </section>
  );
}

const panel = "min-w-0 rounded-2xl border border-line";
const panelHead =
  "flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3";
const more =
  "inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[#2a41b6] hover:underline";

function Worklists({
  data,
  clinical,
}: {
  data: DashboardData;
  clinical: boolean;
}) {
  const date = "/appointments?date=" + data.date;
  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(330px,1fr)]">
      <section className={panel}>
        <div className={panelHead}>
          <h2 className="text-xl font-medium">Today’s queue</h2>
          <Link href={date} className={more}>
            View schedule
            <ArrowUpRight size={15} />
          </Link>
        </div>
        {!data.queue.length ? (
          <p className="px-5 py-12 text-center text-sm text-slate">
            No visits waiting today.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {data.queue.map((v) => {
              const consult = clinical && v.status === "CHECKED_IN";
              return (
                <li key={v.id}>
                  <Link
                    className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-5 py-4 text-sm hover:bg-surface sm:grid-cols-[auto_1fr_1fr_auto]"
                    href={
                      consult
                        ? "/appointments/" + v.id + "/consultation"
                        : date + "&q=" + encodeURIComponent(v.patient.uhid)
                    }
                  >
                    <span className="font-medium tabular-nums">
                      {visitTime(v.startsAt)}
                    </span>
                    <div className="flex min-w-0 items-center gap-3">
                      <PatientAvatar name={v.patient.fullName} />
                      <div className="min-w-0 wrap-anywhere">
                        <p className="font-medium">{v.patient.fullName}</p>
                        <p className="mt-1 text-[13px] text-slate">
                          {v.patient.uhid}
                        </p>
                      </div>
                    </div>
                    <div className="min-w-0 wrap-anywhere max-sm:col-span-full">
                      <p>{v.doctor.name}</p>
                      <p className="mt-1 text-[13px] text-slate">
                        {v.department}
                      </p>
                    </div>
                    <div className="flex min-w-32 items-center justify-between gap-2 max-sm:col-span-full">
                      <StatusBadge status={v.status} />
                      <ArrowUpRight size={16} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {data.scope === "hospital" ? (
        <section className={panel}>
          <div className={panelHead}>
            <h2 className="text-xl font-medium">Ward availability</h2>
            <Link className={more} href="/admissions/beds">
              Bed board
              <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="flex flex-wrap gap-3 px-5 pt-5 text-xs text-slate">
            {[
              ["bg-ink", "Occupied"],
              ["bg-[#0fbcb0]", "Available"],
              ["bg-line", "Offline"],
            ].map(([color, label]) => (
              <span key={label} className="flex items-center gap-1.5">
                <span className={"size-2.5 rounded-full " + color} />
                {label}
              </span>
            ))}
          </div>
          <ul className="divide-y divide-line px-5">
            {data.wards.map((w) => (
              <li key={w.id}>
                <Link
                  className="block py-5 text-sm hover:underline"
                  href={"/admissions/beds?wardId=" + w.id}
                >
                  <div className="flex flex-wrap justify-between gap-2 font-medium wrap-anywhere">
                    <span>{w.name}</span>
                    <span>{w.available} available</span>
                  </div>
                  <div
                    aria-hidden
                    className="my-3 flex h-2 overflow-hidden rounded-full bg-line"
                  >
                    <span
                      className="bg-ink"
                      style={{
                        width: (100 * w.occupied) / (w.total || 1) + "%",
                      }}
                    />
                    <span
                      className="bg-[#0fbcb0]"
                      style={{
                        width: (100 * w.available) / (w.total || 1) + "%",
                      }}
                    />
                  </div>
                  <p className="text-[13px] text-slate">
                    {w.occupied} occupied · {w.total - w.occupied - w.available}{" "}
                    offline · {w.total} total
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          {!data.wards.length && (
            <p className="p-5 text-sm">No wards configured.</p>
          )}
        </section>
      ) : (
        <section className={panel}>
          <div className={panelHead}>
            <h2 className="text-xl font-medium">Assigned stays</h2>
            <Link className={more} href="/admissions">
              View all
              <ArrowUpRight size={15} />
            </Link>
          </div>
          {!data.stays.length ? (
            <p className="p-5 text-sm">No current stays assigned.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.stays.map((s) => (
                <li key={s.id}>
                  <Link
                    className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm hover:bg-surface"
                    href={"/admissions/" + s.id}
                  >
                    <div className="min-w-0 wrap-anywhere">
                      <p className="font-medium">{s.patient.fullName}</p>
                      <p className="mt-1 text-slate">
                        IP-{s.number} · Bed {s.bed.number}
                      </p>
                    </div>
                    <Badge status={s.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
export function Dashboard({
  user,
  role,
}: {
  user: string;
  role: "DOCTOR" | "RECEPTION" | "ADMIN";
}) {
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: async ({ signal }) =>
      (await api<{ data: DashboardData }>("dashboard", { signal })).data,
    staleTime: 0,
    refetchInterval: 60000,
  });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-medium tracking-tight sm:text-4xl">
            Hospital workspace
          </h1>
          <p className="mt-2 text-sm text-slate">
            {user} ·{" "}
            {{ ADMIN: "Admin", RECEPTION: "Reception", DOCTOR: "Doctor" }[role]}
            {query.data && " · " + displayDate(query.data.date) + " IST"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={query.isFetching}
            variant="outline"
            aria-label="Refresh dashboard"
            className="size-11 px-0"
            onClick={() => query.refetch()}
          >
            <RefreshCw
              className={query.isFetching ? "animate-spin" : ""}
              size={17}
            />
          </Button>
          {role !== "DOCTOR" && (
            <>
              <Button asChild variant="outline" className="px-4">
                <Link href="/appointments/new">
                  <CalendarPlus size={16} />
                  Book appointment
                </Link>
              </Button>
              <Button asChild className="px-4">
                <Link href="/patients/new">
                  <UserPlus size={16} />
                  Register patient
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>
      {query.isError ? (
        <Alert message="Could not load the dashboard. Use Refresh dashboard to retry." />
      ) : query.isPending ? (
        <div className="animate-pulse rounded-2xl bg-surface p-8" role="status">
          Loading today’s activity…
        </div>
      ) : (
        <>
          <Metrics data={query.data} />
          <Worklists clinical={role !== "RECEPTION"} data={query.data} />
        </>
      )}
    </>
  );
}
