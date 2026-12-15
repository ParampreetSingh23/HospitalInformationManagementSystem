import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";

export const staffFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  doctorId: true,
} as const;

// Cache only within a server render. Role and active status come from PostgreSQL.
export const currentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  return db.user.findFirst({
    where: {
      id: session.user.id,
      active: true,
      OR: [{ doctorId: null }, { doctor: { active: true } }],
    },
    select: staffFields,
  });
});
export type Actor = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

export async function requireUser() {
  const actor = await currentUser();
  if (!actor) redirect("/login");
  return actor;
}

export function failure(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

export function privateRoute(
  operation: (actor: Actor, request: Request) => Promise<unknown>,
  roles?: readonly Role[],
) {
  return async (request: Request) => {
    try {
      if (
        !["GET", "HEAD"].includes(request.method) &&
        request.headers.get("origin") !== new URL(request.url).origin
      ) {
        return failure(403, "FORBIDDEN", "Invalid request origin.");
      }
      const actor = await currentUser();
      if (!actor)
        return failure(401, "UNAUTHENTICATED", "Sign in to continue.");
      if (roles && !roles.includes(actor.role))
        return failure(
          403,
          "FORBIDDEN",
          "Your role cannot perform this action.",
        );
      const data = await operation(actor, request);
      return Response.json(
        { data },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } catch {
      return failure(
        500,
        "SERVER_ERROR",
        "Unable to complete the request. Try again.",
      );
    }
  };
}
