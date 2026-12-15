import "server-only";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/access";
import { dateIST } from "@/features/scheduling/model";
import { dayRange, visitScope } from "@/features/scheduling/service";

type WardCount = {
  id: string;
  name: string;
  occupied: number;
  available: number;
  total: number;
};
export function dashboard(actor: Actor) {
  const date = dateIST(new Date());
  const doctor = actor.role === "DOCTOR";
  const visits = {
    ...visitScope(actor),
    startsAt: dayRange(date),
    status: { not: "CANCELLED" as const },
  };
  const current = {
    ...(doctor ? { doctorId: actor.doctorId! } : {}),
    status: { not: "DISCHARGED" as const },
  };
  return db.$transaction(
    async (tx) => {
      const statuses = await tx.appointment.groupBy({
        by: ["status"],
        where: visits,
        _count: true,
      });
      const queue = await tx.appointment.findMany({
        where: {
          ...visits,
          status: { in: ["CHECKED_IN", "CONFIRMED", "BOOKED"] },
        },
        select: {
          id: true,
          startsAt: true,
          status: true,
          department: true,
          patient: { select: { fullName: true, uhid: true } },
          doctor: { select: { name: true } },
        },
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
        take: 6,
      });
      const group = await tx.admission.groupBy({
        by: ["status"],
        where: current,
        _count: true,
      });
      const summary = {
        date,
        appointments: statuses.reduce((n, row) => n + row._count, 0),
        checkedIn: statuses.find((s) => s.status === "CHECKED_IN")?._count ?? 0,
        completed: statuses.find((s) => s.status === "COMPLETED")?._count ?? 0,
        admissions: group.reduce((n, row) => n + row._count, 0),
        pendingDischarge:
          group.find((s) => s.status === "DISCHARGE_PENDING")?._count ?? 0,
        queue: queue.map((row) => ({
          ...row,
          startsAt: row.startsAt.toISOString(),
        })),
      };
      if (doctor) {
        const stays = await tx.admission.findMany({
          where: current,
          select: {
            id: true,
            number: true,
            patient: { select: { fullName: true } },
            bed: { select: { number: true } },
            status: true,
          },
          orderBy: { number: "desc" },
          take: 5,
        });
        return { ...summary, scope: "assigned" as const, stays };
      }
      const wards = await tx.$queryRaw<WardCount[]>`SELECT w.id,w.name,
 COUNT(b.id)::int AS total,
 COUNT(b.id) FILTER (WHERE b.status='AVAILABLE')::int AS available,
 COUNT(b.id) FILTER (WHERE b.status='OCCUPIED')::int AS occupied
 FROM "Ward" w LEFT JOIN "Room" r ON r."wardId"=w.id LEFT JOIN "Bed" b ON b."roomId"=r.id
 GROUP BY w.id ORDER BY w.name`;
      const [totals] = await tx.$queryRaw<
        { patients: number; pendingPaise: number }[]
      >`SELECT
 (SELECT count(*)::int FROM "Patient") AS patients,
 COALESCE(SUM(s."balancePaise"),0)::float8 AS "pendingPaise"
 FROM "BillSummary" s JOIN "Bill" b ON b.id=s."billId" WHERE b."closedAt" IS NULL`;
      return {
        ...summary,
        scope: "hospital" as const,
        ...totals,
        wards,
        occupied: wards.reduce((sum, w) => sum + w.occupied, 0),
        available: wards.reduce((sum, w) => sum + w.available, 0),
      };
    },
    { isolationLevel: "RepeatableRead", timeout: 10000 },
  );
}
export type DashboardData = Awaited<ReturnType<typeof dashboard>>;
