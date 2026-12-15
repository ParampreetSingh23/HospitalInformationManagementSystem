import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { Rates } from "@/features/billing/rates";
export const metadata = { title: "Charge rates" };
export default async function RatePage() {
  const actor = await requireUser();
  if (actor.role !== "ADMIN") notFound();
  return <Rates />;
}
