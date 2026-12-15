"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { loginSchema, type LoginInput } from "@/lib/login";
import { Button } from "@/components/ui/button";

const field =
  "h-12 w-full rounded-lg border border-steel bg-white px-3.5 font-normal placeholder:text-steel focus-visible:border-blue focus-visible:outline-offset-0 aria-invalid:border-coral";
export function LoginForm() {
  const [visible, setVisible] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });
  async function submit(values: LoginInput) {
    try {
      const result = await signIn("credentials", {
        ...values,
        redirect: false,
        redirectTo: "/",
      });
      if (result?.ok && !result.error) {
        window.location.replace("/");
        return;
      }
      if (result?.error === "CredentialsSignin") {
        setError("root", {
          message: "Email or password is incorrect. Please try again.",
        });
        return;
      }
    } catch {
      // The user can retry after a network failure without losing their email.
    }
    setError("root", {
      message: "Unable to sign in right now. Please try again.",
    });
  }
  return (
    <form
      noValidate
      onSubmit={handleSubmit(submit)}
      className="mt-9 grid gap-5"
    >
      <div className="grid gap-2">
        <label htmlFor="email" className="text-sm font-medium">
          Work email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          placeholder="name@hospital.org"
          required
          className={field}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p role="alert" id="email-error" className="text-sm text-coral">
            {errors.email.message}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            className={field + " pr-14"}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
          />
          <button
            type="button"
            className="absolute top-0 right-0 grid size-12 cursor-pointer place-items-center rounded-lg text-slate hover:text-ink"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        {errors.password && (
          <p role="alert" id="password-error" className="text-sm text-coral">
            {errors.password.message}
          </p>
        )}
      </div>
      {errors.root && (
        <p
          role="alert"
          className="rounded-lg bg-[#fbd4d4] p-3 text-sm text-coral"
        >
          {errors.root.message}
        </p>
      )}
      <Button
        type="submit"
        className="mt-2 min-h-12 gap-3 text-base"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <>
            <LoaderCircle size={18} className="animate-spin" />
            Signing in…
          </>
        ) : (
          <>
            Sign in <ArrowRight size={19} />
          </>
        )}
      </Button>
    </form>
  );
}
