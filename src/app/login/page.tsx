import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { currentUser } from "@/lib/access";
import { Brand } from "@/components/brand";
import { LoginForm } from "./login-form";
import { HospitalArt } from "./hospital-art";

export const metadata = { title: "Staff sign in" };
export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="mx-auto grid min-h-dvh max-w-[1800px] p-6 sm:p-8 lg:grid-cols-2 lg:p-5">
      <div className="flex flex-col lg:px-[8%] lg:py-6">
        <Brand />
        <section
          aria-labelledby="login-title"
          className="mx-auto flex w-full max-w-[396px] flex-1 flex-col justify-center py-16"
        >
          <h1
            id="login-title"
            className="text-4xl font-medium tracking-[-1.4px] sm:text-[42px] sm:leading-[1.15]"
          >
            Welcome back
          </h1>
          <p className="mt-3 text-base text-slate">
            Sign in to your hospital workspace.
          </p>
          <LoginForm />
        </section>
        <p className="flex items-center gap-2 text-[13px] text-slate">
          <ShieldCheck size={17} className="shrink-0" />
          Use fictional patient information only.
        </p>
      </div>
      <HospitalArt />
    </main>
  );
}
