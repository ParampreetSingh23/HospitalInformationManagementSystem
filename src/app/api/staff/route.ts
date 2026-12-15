import { privateRoute, staffFields } from "@/lib/access";
import { db } from "@/lib/db";

export const GET = privateRoute(
  () =>
    db.user.findMany({
      select: staffFields,
      where: { active: true },
      orderBy: { name: "asc" },
    }),
  ["ADMIN"],
);
