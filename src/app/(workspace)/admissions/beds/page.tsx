import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { BedBoard } from "@/features/admissions/board";
export const metadata = { title: "Bed board" };
export default async function Beds() {
  const actor = await requireUser();
  if (actor.role === "DOCTOR") notFound();
  return <BedBoard admin={actor.role === "ADMIN"} />;
}
