import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { signIn } from "./session";
import { dateIST, dayStart } from "../src/features/scheduling/model";

test("IST date includes 00:00 and stops before the next midnight", () => {
  expect(dateIST("2026-12-14T18:29:59.999Z")).toBe("2026-12-14");
  expect(dateIST("2026-12-14T18:30:00Z")).toBe("2026-12-15");
  expect(dayStart("2026-12-15").toISOString()).toBe("2026-12-14T18:30:00.000Z");
});
test("Dashboard metrics match the underlying rows and open the corresponding reports", async ({
  page,
}) => {
  expect((await page.request.get("/api/dashboard")).status()).toBe(401);
  await signIn(page, "ADMIN");
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    // Other suites create transient demo rows. Compare again if one changed while reading.
    await expect(async () => {
      const { data } = await (await page.request.get("/api/dashboard")).json();
      const { rows } = await db.query(
        `SELECT
 (SELECT count(*)::int FROM "Patient") patients,
 (SELECT count(*)::int FROM "Appointment" WHERE ("startsAt" AT TIME ZONE 'Asia/Kolkata')::date=$1::date AND status<>'CANCELLED') appointments,
 (SELECT count(*)::int FROM "Admission" WHERE status<>'DISCHARGED') admissions,
 (SELECT count(*)::int FROM "Bed" WHERE status='OCCUPIED') occupied,
 (SELECT count(*)::int FROM "Bed" WHERE status='AVAILABLE') available,
 (COALESCE((SELECT SUM(i."unitPaise"*i.quantity) FROM "BillItem" i JOIN "Bill" b ON b.id=i."billId" WHERE b."closedAt" IS NULL),0)
 -COALESCE((SELECT SUM(p."amountPaise") FROM "Payment" p JOIN "Bill" b ON b.id=p."billId" WHERE b."closedAt" IS NULL),0))::int "pendingPaise"`,
        [data.date],
      );
      expect(data).toMatchObject({
        ...rows[0],
        scope: "hospital",
        date: dateIST(new Date()),
      });
    }).toPass({ timeout: 7500 });
  } finally {
    await db.end();
  }
  await page.getByRole("link", { name: /Today’s appointments/ }).click();
  await expect(
    page
      .getByLabel("Status", { exact: true })
      .or(page.getByRole("combobox", { name: "Status" })),
  ).toHaveValue("NON_CANCELLED");
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Workspace" })
    .click();
  await page.getByRole("link", { name: /Pending dues/ }).click();
  await expect(page.getByLabel("Payment status")).toHaveValue("OUTSTANDING");
});
test("Doctor dashboard omits hospital totals and returns only assigned encounters", async ({
  page,
}) => {
  await signIn(page, "DOCTOR");
  const { data } = await (await page.request.get("/api/dashboard")).json();
  expect(data.scope).toBe("assigned");
  for (const name of [
    "patients",
    "pendingPaise",
    "wards",
    "occupied",
    "available",
  ])
    expect(data).not.toHaveProperty(name);
  for (const visit of data.queue)
    expect(visit.doctor.name).toBe("Dr. Meera Rao");
  await expect(
    page.getByRole("heading", { name: "Assigned stays" }),
  ).toBeVisible();
  await expect(page.getByText("Pending dues")).toHaveCount(0);
});
