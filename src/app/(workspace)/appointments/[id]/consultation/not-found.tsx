import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function MissingConsultation() {
  return (
    <div className="mx-auto grid justify-items-center gap-4 py-16 text-center">
      <h1 className="text-2xl font-medium">Consultation unavailable</h1>
      <p className="text-slate">
        Check the visit status and your access to this appointment.
      </p>
      <Button asChild>
        <Link href="/appointments">Return to appointments</Link>
      </Button>
    </div>
  );
}
