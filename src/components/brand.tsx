import Image from "next/image";
import mark from "@/app/icon.svg";

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <Image src={mark} alt="" width={36} height={36} unoptimized />
      <span className="text-[24px] font-semibold tracking-[-1.3px]">HIMS</span>
      <span className="ml-1 rounded-full bg-cream px-2.5 py-1 text-xs font-medium text-[#746019]">
        Demo only
      </span>
    </div>
  );
}
