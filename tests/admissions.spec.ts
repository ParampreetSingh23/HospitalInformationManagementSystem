import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { signIn } from "./session";
import type { Stay, BedRow, Ward } from "../src/features/admissions/model";

const sql = new Client({ connectionString: process.env.DATABASE_URL });
const marker = randomUUID();
test.beforeAll(() => sql.connect());
test.afterEach(async () => {
  await sql.query(
    'DELETE FROM "Bill" WHERE "admissionId" IN (SELECT id FROM "Admission" WHERE reason=$1)',
    [marker],
  );
  await sql.query('DELETE FROM "Admission" WHERE reason=$1', [marker]);
  await sql.query(
    'DELETE FROM "Bed" USING "Room","Ward" WHERE "Bed"."roomId"="Room".id AND "Room"."wardId"="Ward".id AND "Ward".name=$1',
    [marker],
  );
  await sql.query(
    'DELETE FROM "Room" USING "Ward" WHERE "Room"."wardId"="Ward".id AND "Ward".name=$1',
    [marker],
  );
  await sql.query('DELETE FROM "Ward" WHERE name=$1', [marker]);
});
test.afterAll(async () => {
  await sql.end();
});

async function inventory(page: Page) {
  const headers = await signIn(page, "ADMIN");
  const post = (name: string, data: unknown) =>
    page.request.post("/api/" + name, { headers, data });
  const created = await post("wards", { name: marker, rooms: ["501"] });
  expect(created.status()).toBe(201);
  const ward: Ward = (await created.json()).data;
  const add = async (number: string) => {
    const response = await post("beds", {
      roomId: ward.rooms[0].id,
      number,
      type: "Standard",
    });
    expect(response.status()).toBe(201);
    return (await response.json()).data.id as string;
  };
  const first = await add("501-A"),
    second = await add("501-B");
  const list = async (): Promise<BedRow[]> =>
    (await (await page.request.get("/api/beds?wardId=" + ward.id)).json()).data;
  const change = (id: string, status: string) =>
    page.request.patch("/api/beds/" + id, { headers, data: { status } });
  return { headers, post, first, second, ward, list, change };
}
function input(patient: number, bedId: string) {
  return {
    patientId: "demo-patient-" + patient,
    doctorId: "demo-general-medicine",
    department: "General Medicine",
    admittedAt: new Date().toISOString(),
    reason: marker,
    bedId,
  };
}

test("Concurrent bed claims create one stay and one open bill, with no duplicate patient or manual release", async ({
  page,
}) => {
  const { post, first, second, ward, list, change } = await inventory(page);
  expect(
    (
      await post("beds", {
        roomId: ward.rooms[0].id,
        number: "501-a",
        type: "Standard",
      })
    ).status(),
  ).toBe(409);
  expect((await change(first, "OCCUPIED")).status()).toBe(422);
  for (const status of ["CLEANING", "MAINTENANCE"]) {
    expect((await change(first, status)).status()).toBe(200);
    expect((await post("admissions", input(2, first))).status()).toBe(409);
  }
  expect((await change(first, "AVAILABLE")).status()).toBe(200);
  const results = await Promise.all(
    [2, 8].map((n) => post("admissions", input(n, first))),
  );
  expect(results.map((r) => r.status()).sort()).toEqual([201, 409]);
  const stay: Stay = (await results.find((r) => r.ok())!.json()).data;
  expect(stay.bill?.closedAt).toBeNull();
  expect(stay.bed.status).toBe("OCCUPIED");
  expect((await change(first, "AVAILABLE")).status()).toBe(409);
  expect(
    (
      await post("admissions", {
        ...input(2, second),
        patientId: stay.patient.id,
      })
    ).status(),
  ).toBe(409);
  expect((await list()).map((b) => b.status)).toEqual([
    "OCCUPIED",
    "AVAILABLE",
  ]);
  const count = await sql.query(
    'SELECT b.id FROM "Admission" a JOIN "Bill" b ON b."admissionId"=a.id WHERE a.reason=$1',
    [marker],
  );
  expect(count.rows).toEqual([{ id: stay.bill?.id }]);
  await page.goto("/admissions");
  await page.getByLabel("Find patient").fill(stay.patient.uhid);
  await page
    .getByRole("combobox", { name: "Ward", exact: true })
    .selectOption(ward.id);
  await page
    .getByRole("link", { name: new RegExp("IP-" + stay.number) })
    .click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Inpatients" })
    .click();
  await expect(page.getByLabel("Find patient")).toHaveValue(stay.patient.uhid);
  await expect(
    page.getByRole("combobox", { name: "Ward", exact: true }),
  ).toHaveValue(ward.id);
});

test("Admission creation rolls back the bed claim when the database rejects the stay", async ({
  page,
}) => {
  const { post, first, list } = await inventory(page);
  // Simulate a stale Available flag on a test-only bed. The partial index
  // rejects the second admission after its conditional bed update succeeds.
  await sql.query(
    `INSERT INTO "Admission" (id,"patientId","doctorId","bedId","admittedAt",department,reason)
 VALUES ($1::text,'demo-patient-2','demo-general-medicine',$2,now(),'General Medicine',$1)`,
    [marker, first],
  );
  const response = await post("admissions", input(8, first));
  expect(response.status()).toBe(409);
  expect((await response.json()).error.code).toBe("ADMISSION_CONFLICT");
  const [bed] = await list();
  expect(bed.status).toBe("AVAILABLE");
  expect(bed.admissions.map((s) => s.id)).toEqual([marker]);
});

test("Admin admits from a completed visit on mobile, recovers from a stale bed and verifies history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const { first, ward, change } = await inventory(page);
  await page.goto("/appointments/demo-completed-visit/consultation");
  await page.getByRole("link", { name: "Admit patient" }).click();
  await expect(page.getByLabel("Attending doctor")).toHaveValue(
    "demo-general-medicine",
  );
  await expect(page.getByRole("button", { name: /101-A/ })).toBeDisabled();
  await page.getByLabel("Reason for admission").fill(marker);
  await page
    .getByRole("combobox", { name: "Ward", exact: true })
    .selectOption(ward.id);
  const stale = page.getByRole("button", { name: /501-A/ });
  await stale.click();
  expect((await change(first, "CLEANING")).status()).toBe(200);
  page.on("dialog", (dialog) => dialog.accept());
  const submit = page.getByRole("button", { name: "Confirm admission" });
  await submit.click();
  await expect(page.getByText(/no longer available/)).toBeVisible();
  await expect(stale).toBeDisabled();
  await expect(page.getByLabel("Reason for admission")).toHaveValue(marker);
  await page.getByRole("button", { name: /501-B/ }).click();
  await submit.click();
  await expect(page.getByText(/Patient admitted/)).toBeVisible();
  const path = page.url().split("?")[0];
  await page.reload();
  await expect(page.getByText("Occupied", { exact: true })).toBeVisible();
  await expect(page.getByText("Open bill", { exact: true })).toBeVisible();
  const stay = (
    await (
      await page.request.get("/api/admissions/" + path.split("/").at(-1))
    ).json()
  ).data;
  expect(stay.consultation.appointmentId).toBe("demo-completed-visit");
  await page.getByRole("link", { name: "Patient history" }).click();
  await expect(
    page.getByRole("heading", { name: "Admission history" }),
  ).toBeVisible();
  await expect(page.getByText(/Room 501 · Bed 501-B/)).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.goto("/admissions/new?appointmentId=demo-completed-visit");
  await expect(page).toHaveURL(path);
});

test("Reception can admit but cannot configure beds or link an unrelated consultation", async ({
  page,
}) => {
  const { first } = await inventory(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
  const headers = await signIn(page, "RECEPTION");
  const source = (
    await (
      await page.request.get("/api/appointments/demo-completed-visit")
    ).json()
  ).data.admissionSource;
  const admit = (data: unknown) =>
    page.request.post("/api/admissions", { headers, data });
  expect(
    (
      await admit({ ...input(8, first), consultationId: source.consultationId })
    ).status(),
  ).toBe(422);
  expect(
    (
      await admit({
        ...input(8, first),
        admittedAt: new Date(Date.now() + 3600000).toISOString(),
      })
    ).status(),
  ).toBe(422);
  expect(
    (
      await page.request.patch("/api/beds/" + first, {
        headers,
        data: { status: "CLEANING" },
      })
    ).status(),
  ).toBe(403);
  expect((await admit(input(8, first))).status()).toBe(201);
});

test("Doctor sees only assigned admissions and cannot access inventory or bills", async ({
  page,
}) => {
  const headers = await signIn(page, "DOCTOR");
  const get = (path: string) => page.request.get("/api/" + path);
  expect((await get("admissions/demo-admission-6")).status()).toBe(404);
  const mine = (await (await get("admissions/demo-admission-7")).json()).data;
  expect(mine.doctor.id).toBe("demo-general-medicine");
  expect(mine).not.toHaveProperty("bill");
  expect((await get("patients/demo-patient-7")).status()).toBe(200);
  expect((await get("beds")).status()).toBe(403);
  expect((await get("wards")).status()).toBe(403);
  expect(
    (
      await page.request.post("/api/admissions", { headers, data: {} })
    ).status(),
  ).toBe(403);
  await page.goto("/admissions");
  await expect(
    page.getByRole("heading", { name: "My inpatients" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Admit patient" })).toHaveCount(
    0,
  );
});

test("Admin adds a ward and bed, filters and persists a cleaning change", async ({
  page,
}) => {
  await signIn(page, "ADMIN");
  await page.goto("/admissions/beds");
  await page.getByText("Add a ward or bed").click();
  await page.getByLabel("Ward name").fill(marker);
  await page.getByLabel(/Room numbers/).fill("520,521");
  await page.getByRole("button", { name: "Add ward" }).click();
  await expect(page.getByText(/Ward created/)).toBeVisible();
  await page
    .getByLabel("Ward and room")
    .selectOption({ label: marker + " · 520" });
  await page.getByLabel("Bed number").fill("520-B");
  await page.getByLabel("Bed type").fill("Private");
  await page.getByRole("button", { name: "Add bed" }).click();
  await expect(page.getByText("Bed added.")).toBeVisible();
  await page.getByLabel("Change status of bed 520-B").selectOption("CLEANING");
  await expect(page.getByText("Bed status updated.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Cleaning ·/ }).click();
  await expect(page.getByText("520-B", { exact: true })).toBeVisible();
  await expect(page.getByText("101-A", { exact: true })).toHaveCount(0);
});
