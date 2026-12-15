import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

export function createDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");
  const adapter = new PrismaPg({
    connectionString,
    // The Prisma adapter sends UTC timestamps without offsets. Keep PostgreSQL
    // sessions in UTC even on local servers configured with a regional zone.
    options: "-c timezone=UTC",
    max: 5,
    connectionTimeoutMillis: 5000,
  });
  return new PrismaClient({ adapter });
}
