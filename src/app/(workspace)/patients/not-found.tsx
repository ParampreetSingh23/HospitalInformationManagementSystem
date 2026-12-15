import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PatientNotFound() {
  return (
    <section className="mx-auto grid max-w-md justify-items-center gap-4 py-14 text-center">
      <h1 className="text-2xl font-medium">Record unavailable</h1>
      <p className="text-slate">
        This page is unavailable for your account or the record could not be
        found.
      </p>
      <Button asChild>
        <Link href="/patients">Return to patients</Link>
      </Button>
    </section>
  );
}
