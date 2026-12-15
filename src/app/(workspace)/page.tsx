import { requireUser, staffFields } from "@/lib/access";
import { db } from "@/lib/db";
import { Dashboard } from "@/features/dashboard/dashboard";

const labels = { ADMIN: "Admin", RECEPTION: "Reception", DOCTOR: "Doctor" };
export default async function Workspace() {
  const actor = await requireUser();
  const staff =
    actor.role === "ADMIN"
      ? await db.user.findMany({
          where: { active: true },
          select: staffFields,
          orderBy: { name: "asc" },
        })
      : null;
  return (
    <div className="grid min-w-0 gap-6">
      <Dashboard user={actor.name} role={actor.role} />
      {staff && (
        <section className="min-w-0 rounded-2xl border border-line p-5 sm:p-6">
          <h2 className="text-xl font-medium">Staff directory</h2>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {staff.map((person) => (
              <li key={person.id} className="min-w-0 wrap-anywhere">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-medium">{person.name}</span>
                  <span className="rounded-full bg-surface px-3 py-1 text-xs text-slate">
                    {labels[person.role]}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate">{person.email}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
