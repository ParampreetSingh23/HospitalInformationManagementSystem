import "dotenv/config";
import bcrypt from "bcrypt";
import { z } from "zod";
import { createDatabase } from "../src/lib/database";

const db = createDatabase();
const accounts = [
  { role: "ADMIN", email: "admin@hims.test", name: "Aditi Shah" },
  { role: "RECEPTION", email: "reception@hims.test", name: "Rohan Das" },
  { role: "DOCTOR", email: "doctor@hims.test", name: "Dr. Meera Rao" },
] as const;

async function seed() {
  const hashes = await Promise.all(
    accounts.map(async ({ role }) => {
      const key = "SEED_" + role + "_PASSWORD";
      const password = z
        .string()
        .min(12)
        .refine((v) => Buffer.byteLength(v) <= 72)
        .safeParse(process.env[key]);
      if (!password.success)
        throw new Error(
          key + " must contain at least 12 characters and at most 72 bytes",
        );
      return bcrypt.hash(password.data, 12);
    }),
  );
  await db.$transaction(async (tx) => {
    const profile = await tx.doctor.upsert({
      where: { id: "demo-general-medicine" },
      create: {
        id: "demo-general-medicine",
        name: accounts[2].name,
        department: "General Medicine",
        speciality: "Internal Medicine",
      },
      update: {},
    });
    for (const [index, account] of accounts.entries()) {
      const passwordHash = hashes[index];
      await tx.user.upsert({
        where: { email: account.email },
        create: {
          ...account,
          passwordHash,
          doctorId: account.role === "DOCTOR" ? profile.id : null,
        },
        update: { passwordHash },
      });
    }
  });
  console.log("Three demo accounts seeded.");
}
seed()
  .catch((error) => {
    console.error(
      error instanceof Error && error.message.startsWith("SEED_")
        ? error.message
        : "Seeding failed. Check the database connection and migrations.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
