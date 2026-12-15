"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";

const entries = [
  { href: "/", label: "Workspace", icon: LayoutGrid },
  { href: "/patients", label: "Patients", icon: UsersRound },
];
export function WorkspaceNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="order-last mt-3 flex w-full gap-1 md:order-none md:mt-0 md:w-auto"
    >
      {entries.map(({ href, label, icon: Icon }) => {
        const active = path === href || path.startsWith(href + "/");
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium",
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
