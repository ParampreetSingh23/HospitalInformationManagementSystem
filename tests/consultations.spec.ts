import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { dateIST, shiftDay } from "../src/features/scheduling/model";
import { signIn } from "./session";

const marker = randomUUID();
const day = shiftDay(dateIST(new Date()), -4);
const sql = new Client({ connectionString: process.env.DATABASE_URL });
const sample = {
  symptoms: "Demo symptoms",
  diagnosis: "Fictional assessment",
  notes: "Private example notes",
  advice: "Demo follow-up",
  prescription: [
    {
      medicine: "Sample tablet B",
      dose: "Demo dose B",
      frequency: "Schedule B",
      duration: "Sample course B",
    },
    {
      medicine: "Sample tablet A",
      dose: "Demo dose A",
      frequency: "Schedule A",
      duration: "Sample course A",
    },
  ],
};
const endpoint = (id: string) => "/api/appointments/" + id + "/consultation";
test.beforeAll(async () => {
  await sql.connect();
});
test.afterAll(async () => {
  try {
    await sql.query(
      'DELETE FROM "Consultation" WHERE "appointmentId" IN (SELECT id FROM "Appointment" WHERE reason=$1)',
      [marker],
    );
    await sql.query('DELETE FROM "Appointment" WHERE reason=$1', [marker]);
  } finally {
    await sql.end();
  }
});
async function fixture(
  time: string,
  doctor = "demo-general-medicine",
  status = "CHECKED_IN",
) {
  const id = randomUUID();
  await sql.query(
    `INSERT INTO "Appointment" (id,"doctorId","patientId",department,"startsAt",reason,status,"updatedAt")
    SELECT $1,id,'demo-patient-5',department,$2,$3,$4::"AppointmentStatus",now() FROM "Doctor" WHERE id=$5`,
    [id, day + "T" + time + ":00+05:30", marker, status, doctor],
  );
  return id;
}

test("assigned Doctor validates, reviews and completes a mobile consultation with ordered items", async ({
  page,
}) => {
  const id = await fixture("09:00");
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, "DOCTOR");
  await page.goto("/appointments?date=" + day);
  await page.getByRole("link", { name: "Start consultation" }).click();
  const complete = page.getByRole("button", {
    name: "Complete visit",
    exact: true,
  });
  await complete.click();
  await expect(page.getByText("Enter symptoms.")).toBeVisible();
  for (const key of ["symptoms", "diagnosis", "notes", "advice"] as const) {
    await page.locator('[name="' + key + '"]').fill(sample[key]);
  }
  await page.getByRole("button", { name: "Add item" }).click();
  await complete.click();
  await expect(page.getByText("Enter medicine.")).toBeVisible();
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByRole("button", { name: "Add item" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remove item 3" }).click();
  for (const [index, item] of sample.prescription.entries()) {
    for (const [key, value] of Object.entries(item)) {
      await page
        .locator('[name="prescription.' + index + "." + key + '"]')
        .fill(value);
    }
  }
  await complete.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Aarav Jain");
  await expect(dialog).toContainText("2 prescription items");
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  expect((await page.request.get(endpoint(id))).status()).toBe(404);
  await complete.click();
  await dialog.getByRole("button", { name: "Save and complete" }).click();
  await expect(
    page.getByText("Consultation saved. The visit is complete."),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Consultation summary" }),
  ).toBeVisible();
  await expect(page.getByText(sample.notes)).toBeVisible();
  await expect(complete).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  const { data } = await (await page.request.get(endpoint(id))).json();
  expect(data).toMatchObject({
    ...sample,
    appointmentId: id,
    recordedBy: { name: "Dr. Meera Rao" },
  });
  await page.getByRole("link", { name: "Patient history" }).click();
  const row = page.getByRole("listitem").filter({ hasText: marker });
  await expect(
    row.getByText("Completed", { exact: true }).first(),
  ).toBeVisible();
  await row.getByRole("link", { name: "View consultation" }).click();
  await expect(page.getByText(sample.diagnosis)).toBeVisible();
});

test("Admin completion is atomic, duplicate requests conflict and invalid fields leave the visit open", async ({
  page,
}) => {
  const id = await fixture("11:00");
  const headers = await signIn(page, "ADMIN");
  const url = endpoint(id);
  const post = (data: unknown) => page.request.post(url, { headers, data });
  for (const invalid of [
    { notes: " " },
    { diagnosis: "" },
    { recordedById: "forged" },
    { prescription: [{ medicine: "Missing dose" }] },
    { symptoms: "x".repeat(2001) },
  ]) {
    expect((await post({ ...sample, ...invalid })).status()).toBe(422);
  }
  const getVisit = async () =>
    (await (await page.request.get("/api/appointments/" + id)).json()).data;
  expect((await getVisit()).status).toBe("CHECKED_IN");
  const results = await Promise.all([post(sample), post(sample)]);
  expect(results.map((r) => r.status()).sort()).toEqual([201, 409]);
  const { data } = await results.find((r) => r.status() === 201)!.json();
  expect(data.recordedBy.name).toBe("Aditi Shah");
  expect(
    (await results.find((r) => r.status() === 409)!.json()).error.code,
  ).toBe("VISIT_COMPLETED");
  expect(await getVisit()).toMatchObject({
    status: "COMPLETED",
    admissionSource: {
      patientId: "demo-patient-5",
      doctorId: "demo-general-medicine",
      department: "General Medicine",
      consultationId: data.id,
    },
  });
  const rows = await sql.query(
    `SELECT COUNT(DISTINCT c.id)::int AS consultations,COUNT(p.id)::int AS items
    FROM "Consultation" c LEFT JOIN "PrescriptionItem" p ON p."consultationId"=c.id WHERE c."appointmentId"=$1`,
    [id],
  );
  expect(rows.rows[0]).toEqual({ consultations: 1, items: 2 });
  const emptyId = await fixture("11:30");
  const empty = await page.request.post(endpoint(emptyId), {
    headers,
    data: { ...sample, prescription: [] },
  });
  expect(empty.status()).toBe(201);
  expect((await empty.json()).data.prescription).toEqual([]);
});

test("Reception sees the completed status without access to clinical notes", async ({
  page,
}) => {
  const id = "demo-completed-visit";
  const url = endpoint(id);
  expect((await page.request.get(url)).status()).toBe(401);
  const headers = await signIn(page, "RECEPTION");
  expect((await page.request.get(url)).status()).toBe(403);
  expect(
    (
      await page.request.post(endpoint("demo-visit-2"), {
        headers,
        data: sample,
      })
    ).status(),
  ).toBe(403);
  for (const path of [
    "/api/appointments/" + id,
    "/api/appointments?patientId=demo-patient-5",
    "/api/patients/demo-patient-5",
  ]) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(200);
    expect(await response.text()).not.toMatch(
      /"notes"|"diagnosis"|"advice"|"symptoms"|"prescription"|Sample tablet A/,
    );
  }
  await page.goto("/patients/demo-patient-5?section=visits");
  await expect(
    page
      .getByText("Completed", { exact: true })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View consultation" }),
  ).toHaveCount(0);
  await page.goto("/appointments/" + id + "/consultation");
  await expect(page.getByText("Consultation unavailable")).toBeVisible();
  await expect(page.getByText("Sample tablet A")).toHaveCount(0);
});

test("Doctor cannot consult another doctor's patients or bypass check-in", async ({
  page,
}) => {
  const other = await fixture("12:00", "demo-cardiology");
  const waiting = await fixture("12:30", "demo-general-medicine", "CONFIRMED");
  const headers = await signIn(page, "DOCTOR");
  for (const [id, status] of [
    [other, 404],
    [waiting, 409],
  ] as const) {
    expect(
      (
        await page.request.post(endpoint(id), { headers, data: sample })
      ).status(),
    ).toBe(status);
    expect((await page.request.get(endpoint(id))).status()).toBe(404);
    await page.goto("/appointments/" + id + "/consultation");
    await expect(page.getByText("Consultation unavailable")).toBeVisible();
  }
});

test("an unassigned Doctor cannot open another doctor’s saved notes", async ({
  page,
}) => {
  const other = await fixture("13:00", "demo-cardiology");
  const headers = await signIn(page, "ADMIN");
  const url = endpoint(other);
  expect(
    (await page.request.post(url, { headers, data: sample })).status(),
  ).toBe(201);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, "DOCTOR");
  expect((await page.request.get(url)).status()).toBe(404);
  await page.goto("/appointments/" + other + "/consultation");
  await expect(page.getByText("Consultation unavailable")).toBeVisible();
  await expect(page.getByText(sample.notes)).toHaveCount(0);
});
