import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { privateRoute, jsonBody, failure } from "@/lib/access";
import { billingStaff, rateFields, getRates } from "@/features/billing/service";
import { rateInput } from "@/features/billing/model";
export const GET = privateRoute(
  (actor) => getRates(actor.role === "ADMIN"),
  billingStaff,
);
export const POST = privateRoute(
  async (_, request) => {
    const input = rateInput.parse(await jsonBody(request));
    try {
      const data = await db.rate.create({ data: input, select: rateFields });
      return Response.json(
        { data },
        { status: 201, headers: { "Cache-Control": "private, no-store" } },
      );
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        return failure(
          409,
          "DUPLICATE_RATE",
          "A rate with this name already exists in this category.",
        );
      throw e;
    }
  },
  ["ADMIN"],
);
