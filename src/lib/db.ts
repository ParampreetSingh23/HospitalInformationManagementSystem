import "server-only";
import { createDatabase } from "./database";

const globalDb = globalThis as typeof globalThis & {
  hims?: ReturnType<typeof createDatabase>;
};
export const db = globalDb.hims ?? createDatabase();
if (process.env.NODE_ENV !== "production") globalDb.hims = db;
