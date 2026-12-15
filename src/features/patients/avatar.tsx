import { cn } from "@/lib/utils";

const colors = [
  "bg-teal",
  "bg-rose",
  "bg-cream",
  "bg-lavender",
  "bg-[#ffe6cd]",
];
export function PatientAvatar({
  name,
  large = false,
}: {
  name: string;
  large?: boolean;
}) {
  const words = name.split(/\s+/);
  const initials =
    words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "");
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-medium uppercase text-ink",
        large ? "size-14 text-xl" : "size-10 text-sm",
        colors[(name.charCodeAt(0) + name.length) % colors.length],
      )}
    >
      {initials}
    </span>
  );
}
