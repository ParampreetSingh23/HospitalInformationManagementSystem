import { statusLabels, type VisitStatus } from "./model";
import { cn } from "@/lib/utils";

export const inputStyle =
  "block min-w-0 w-full min-h-11 rounded-lg border border-steel bg-white px-3 py-2 text-base font-normal text-ink sm:text-sm";
export const fieldStyle =
  "grid min-w-0 content-start gap-2 text-sm font-medium";
export function Alert({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-xl bg-[#fbd4d4] p-3 text-sm text-coral">
      {message}
    </p>
  );
}
export function Notice({ message }: { message: string }) {
  return (
    <p
      role="status"
      className="rounded-xl bg-teal p-3 text-sm font-medium text-[#187574]"
    >
      {message}
    </p>
  );
}
const badges = {
  BOOKED: "bg-surface text-slate",
  CONFIRMED: "bg-lavender text-[#2a41b6]",
  CHECKED_IN: "bg-cream text-[#746019]",
  CANCELLED: "bg-[#ffc6c6] text-coral",
  COMPLETED: "bg-teal text-[#187574]",
};
export function StatusBadge({ status }: { status: VisitStatus }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-3 py-1 text-[13px] font-semibold whitespace-nowrap",
        badges[status],
      )}
    >
      {statusLabels[status]}
    </span>
  );
}
