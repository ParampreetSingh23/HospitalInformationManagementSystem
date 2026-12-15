"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ReceiptText,
  BedDouble,
  LayoutGrid,
  UsersRound,
  CalendarDays,
  Stethoscope,
} from "lucide-react";
import { cn } from "@/lib/utils";

const entries = [
  { href: "/", label: "Workspace", icon: LayoutGrid },
  { href: "/patients", label: "Patients", icon: UsersRound },
  { href: "/appointments", label: "Appointments", icon: CalendarDays },
  { href: "/admissions", label: "Inpatients", icon: BedDouble },
  { href: "/bills", label: "Billing", icon: ReceiptText },
  { href: "/doctors", label: "Doctors", icon: Stethoscope },
];
export function WorkspaceNav({ billing }: { billing: boolean }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="order-last mt-3 flex w-full flex-wrap gap-1 xl:order-none xl:mt-0 xl:w-auto"
    >
      {entries
        .filter((e) => billing || e.href !== "/bills")
        .map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium max-sm:w-[48%]",
                active ? "bg-ink text-white" : "text-slate hover:bg-surface",
              )}
            >
              <Icon size={16} />
              {label}
            </Link>
          );
        })}
    </nav>
  );
}
