import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { Ledger } from "@/features/billing/ledger";
export const metadata = { title: "Bill details" };
export default async function BillPage({ params }: PageProps<"/bills/[id]">) {
  const actor = await requireUser();
  if (actor.role === "DOCTOR") notFound();
  const { id } = await params;
  return <Ledger key={id} id={id} admin={actor.role === "ADMIN"} />;
}
