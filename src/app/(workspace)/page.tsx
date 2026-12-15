import { BadgeCheck, Building2, Mail } from "lucide-react";
import { requireUser, staffFields } from "@/lib/access";
import { db } from "@/lib/db";

const labels = { ADMIN: "Admin", RECEPTION: "Reception", DOCTOR: "Doctor" };
export default async function Workspace() {
  const user = await requireUser();
  const staff =
    user.role === "ADMIN"
      ? await db.user.findMany({
          where: { active: true },
          select: staffFields,
          orderBy: { name: "asc" },
        })
      : null;
  const doctor = user.doctorId
    ? await db.doctor.findUnique({
        where: { id: user.doctorId },
        select: { department: true },
      })
    : null;
  return (
    <>
      <h1 className="text-[28px] font-medium tracking-tight">
        Hospital workspace
      </h1>
      <section
        className="mt-6 rounded-[28px] bg-lavender p-6 sm:p-8"
        aria-label="Your profile"
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium">
          <BadgeCheck size={16} />
          {labels[user.role]}
        </span>
        <h2 className="mt-5 text-3xl font-medium tracking-tight">
          Welcome, {user.name}
        </h2>
        <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate">
          <p className="flex items-center gap-2">
            <Mail size={16} />
            {user.email}
          </p>
          {doctor && (
            <p className="flex items-center gap-2">
              <Building2 size={16} />
              {doctor.department}
            </p>
          )}
        </div>
      </section>
      {staff && (
        <section className="mt-10">
          <h2 className="text-xl font-medium">Staff directory</h2>
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line px-4 sm:px-6">
            {staff.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 py-4"
              >
                <div>
                  <p className="font-medium">{member.name}</p>
                  <p className="text-sm text-slate">{member.email}</p>
                </div>
                <span className="rounded-full bg-surface px-3 py-1 text-sm">
                  {labels[member.role]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
