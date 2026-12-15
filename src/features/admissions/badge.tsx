import {
  admissionLabels,
  bedLabels,
  type BedStatus,
  type StayStatus,
} from "./model";
const styles = {
  ADMITTED: "bg-lavender text-[#2a41b6]",
  DISCHARGE_PENDING: "bg-cream text-[#746019]",
  DISCHARGED: "bg-surface text-slate",
  OCCUPIED: "bg-lavender text-[#2a41b6]",
  AVAILABLE: "bg-teal text-[#187574]",
  CLEANING: "bg-cream text-[#746019]",
  MAINTENANCE: "bg-[#fbd4d4] text-coral",
};
const names = { ...admissionLabels, ...bedLabels };
export function Badge({ status }: { status: BedStatus | StayStatus }) {
  return (
    <span
      className={
        "inline-flex rounded-full px-3 py-1 text-[13px] font-semibold whitespace-nowrap " +
        styles[status]
      }
    >
      {names[status]}
    </span>
  );
}
