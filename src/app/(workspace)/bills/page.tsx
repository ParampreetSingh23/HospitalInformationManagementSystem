import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { Bills } from "@/features/billing/list";
export const metadata = { title: "Billing" };
export default async function Billing() {
  const actor = await requireUser();
  if (actor.role === "DOCTOR") notFound();
  return <Bills admin={actor.role === "ADMIN"} />;
}
