import { seedBilling } from "./billing-seed";
import { seedSchedule } from "./schedule-seed";
import { seedInpatients } from "./inpatient-seed";
import "dotenv/config";
import bcrypt from "bcrypt";
import { z } from "zod";
import { createDatabase } from "../src/lib/database";

const db = createDatabase();
const patients = [
  ["Nisha Kapoor", "1991-03-02", "FEMALE", "Ravi Kapoor"],
  ["Dev Sharma", "1982-11-17", "MALE", "Isha Sharma"],
  ["Tara Bose", "2016-09-30", "FEMALE", "Parth Bose"],
  ["Kabir Nair", "1957-01-21", "MALE", "Diya Nair"],
  ["Aarav Jain", "1999-06-13", "MALE", "Sana Jain"],
  ["Maya Iyer", "1972-05-14", "FEMALE", "Alok Iyer"],
  ["Ishaan Roy", "2003-12-16", "MALE", "Riya Roy"],
  ["Anika Mehta", "1989-08-07", "FEMALE", "Rohan Mehta"],
] as const;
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
  await db.$transaction(
    async (tx) => {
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
      for (const [
        i,
        [fullName, dob, gender, emergencyName],
      ] of patients.entries()) {
        const id = "demo-patient-" + (i + 1);
        await tx.patient.upsert({
          where: { id },
          update: {},
          create: {
            id,
            fullName,
            dateOfBirth: new Date(dob),
            gender,
            emergencyName,
            phone: "+1202555010" + i,
            emergencyPhone: "+1202555011" + i,
            address: i + 10 + " Garden Lane, Demo Heights, Sample City",
            createdAt: new Date(Date.now() - (i + 1) * 86400000),
          },
        });
      }
      await seedSchedule(tx);
      await seedInpatients(tx);
      await seedBilling(tx);
    },
    { timeout: 30000 },
  );
  console.log(
    "Seeded staff, fictional patients, doctors, appointments, a consultation, inpatient stays and sample bills.",
  );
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
