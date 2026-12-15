import { notFound } from "next/navigation";
import { requireUser } from "@/lib/access";
import { PatientForm } from "@/features/patients/form";
import { todayIST } from "@/features/patients/model";

export const metadata = { title: "Register patient" };
export default async function RegisterPage() {
  const user = await requireUser();
  if (user.role === "DOCTOR") notFound();
  return <PatientForm today={todayIST()} />;
}
