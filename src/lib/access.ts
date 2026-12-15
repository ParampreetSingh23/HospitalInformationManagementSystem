import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { z } from "zod";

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

export async function jsonBody(request: Request) {
  try {
    return (await request.json()) as unknown;
  } catch {
    throw new SyntaxError("Invalid request body");
  }
}

export function privateRoute<
  Params extends Record<string, string> = Record<string, never>,
>(
  operation: (
    actor: Actor,
    request: Request,
    params: Params,
  ) => Promise<unknown>,
  roles?: readonly Role[],
) {
  return async (request: Request, context: { params: Promise<Params> }) => {
    try {
      const actor = await currentUser();
      if (!actor)
        return failure(401, "UNAUTHENTICATED", "Sign in to continue.");
      if (
        !["GET", "HEAD"].includes(request.method) &&
        request.headers.get("origin") !==
          new URL(process.env.AUTH_URL || request.url).origin
      ) {
        return failure(403, "FORBIDDEN", "Invalid request origin.");
      }
      if (roles && !roles.includes(actor.role))
        return failure(
          403,
          "FORBIDDEN",
          "Your role cannot perform this action.",
        );
      const data = await operation(actor, request, await context.params);
      if (data instanceof Response) return data;
      return Response.json(
        { data },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } catch (error) {
      if (
        error instanceof SyntaxError &&
        error.message === "Invalid request body"
      )
        return failure(400, "INVALID_JSON", "Send a valid JSON request.");
      if (error instanceof z.ZodError) {
        return Response.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Check the submitted fields.",
              fields: z.flattenError(error).fieldErrors,
            },
          },
          { status: 422, headers: { "Cache-Control": "private, no-store" } },
        );
      }
      return failure(
        500,
        "SERVER_ERROR",
        "Unable to complete the request. Try again.",
      );
    }
  };
}
