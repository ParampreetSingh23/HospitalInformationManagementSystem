import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { signIn } from "./session";
import { dateIST, shiftDay } from "../src/features/scheduling/model";

const marker = randomUUID();
const today = dateIST(new Date());
const tomorrow = shiftDay(today, 1);
const doctorId = "demo-general-medicine";
const doctorName = "Dr. Test " + marker;
const appointment = {
  doctorId,
  patientId: "demo-patient-8",
  department: "General Medicine",
  reason: marker,
  startsAt: tomorrow + "T02:00:00+05:30",
};
test.afterAll(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('DELETE FROM "Appointment" WHERE reason = $1', [marker]);
    await client.query('DELETE FROM "Doctor" WHERE name = $1', [doctorName]);
  } finally {
    await client.end();
  }
});

test("Admin creates and edits weekly availability, invalid and inactive schedules cannot be booked", async ({
  page,
}) => {
  const headers = await signIn(page, "ADMIN");
  await page.goto("/doctors");
  await page.getByRole("button", { name: "Add doctor" }).click();
  await page.getByLabel("Doctor name").fill(doctorName);
  await page.getByLabel("Department").fill("Demo clinic");
  await page.getByLabel("Speciality").fill("General care");
  await page.getByLabel("Add Monday hours").click();
  await page.getByRole("button", { name: "Save doctor" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "overlap" }),
  ).toBeVisible();
  await page.getByLabel("Remove Monday hours").last().click();
  await page.getByRole("button", { name: "Save doctor" }).click();
  await page.getByRole("button", { name: "Edit " + doctorName }).click();
  await page.getByLabel("Monday start").selectOption("600");
  await page.getByRole("button", { name: "Save doctor" }).click();
  await expect(page.getByText(doctorName + " saved.")).toBeVisible();
  const api = page.request;
  const result = await (
    await api.get("/api/doctors?department=Demo%20clinic")
  ).json();
  const doctor = result.data.find(
    (d: { name: string }) => d.name === doctorName,
  );
  expect(doctor.availability[0].startMinute).toBe(600);
  const url = "/api/doctors/" + doctor.id;
  const hours = { weekday: 1, startMinute: 540, endMinute: 720 };
  expect(
    (
      await api.patch(url, { headers, data: { availability: [hours, hours] } })
    ).status(),
  ).toBe(422);
  const payload = {
    ...appointment,
    doctorId: doctor.id,
    department: doctor.department,
  };
  expect(
    (await api.post("/api/appointments", { headers, data: payload })).status(),
  ).toBe(422);
  expect(
    (await api.patch(url, { headers, data: { active: false } })).status(),
  ).toBe(200);
  expect(
    (
      await api.patch(url, { headers, data: { speciality: "Updated" } })
    ).status(),
  ).toBe(200);
  expect(
    (await api.post("/api/appointments", { headers, data: payload })).status(),
  ).toBe(409);
  expect(
    (await (await api.get(url + "/slots?date=" + tomorrow)).json()).data,
  ).toEqual([]);
});

test("Reception books from profile on mobile, confirms, filters and cancels", async ({
  page,
}) => {
  const headers = await signIn(page, "RECEPTION");
  expect(
    (await page.request.post("/api/doctors", { headers, data: {} })).status(),
  ).toBe(403);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/patients/demo-patient-8");
  await page.getByRole("link", { name: "Book appointment" }).click();
  await page.getByLabel("Appointment date").fill(tomorrow);
  await page.getByRole("button", { name: "04:30" }).click();
  await page.getByLabel("Reason for visit").fill(marker);
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(page.getByText(/Appointment booked · Anika/)).toBeVisible();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText(/Confirmed · Anika/)).toBeVisible();
  await page
    .getByRole("combobox", { name: "Status" })
    .selectOption("CONFIRMED");
  await page.getByLabel("Patient", { exact: true }).fill("Anika");
  await expect(page.getByText(marker, { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText(/Cancelled · Anika/)).toBeVisible();
  await page.goto("/patients/demo-patient-8");
  await page.getByRole("button", { name: "Visits" }).click();
  await expect(
    page.getByText("Cancelled", { exact: true }).first(),
  ).toBeVisible();
});

test("a racing slot has one winner, cancellation frees it and status changes are guarded", async ({
  page,
}) => {
  const headers = await signIn(page, "ADMIN");
  const api = page.request;
  const book = (patientId: string) =>
    api.post("/api/appointments", {
      headers,
      data: { ...appointment, patientId },
    });
  const attempts = await Promise.all([
    book("demo-patient-8"),
    book("demo-patient-7"),
  ]);
  expect(attempts.map((r) => r.status()).sort()).toEqual([201, 409]);
  expect(
    (await attempts.find((r) => r.status() === 409)!.json()).error.code,
  ).toBe("SLOT_TAKEN");
  const visit = (await attempts.find((r) => r.status() === 201)!.json()).data;
  const sql = new Client({ connectionString: process.env.DATABASE_URL });
  await sql.connect();
  try {
    const stored = await sql.query(
      'SELECT "startsAt" FROM "Appointment" WHERE id=$1',
      [visit.id],
    );
    expect(stored.rows[0].startsAt.toISOString()).toBe(
      new Date(appointment.startsAt).toISOString(),
    );
    expect(visit.startsAt).toBe(stored.rows[0].startsAt.toISOString());
  } finally {
    await sql.end();
  }
  const url = "/api/appointments/" + visit.id;
  const change = (status: string) =>
    api.patch(url, { headers, data: { status } });
  const slots = async () =>
    (
      await (
        await api.get("/api/doctors/" + doctorId + "/slots?date=" + tomorrow)
      ).json()
    ).data;
  expect(await slots()).not.toContain(visit.startsAt);
  expect((await change("CHECKED_IN")).status()).toBe(409);
  expect((await change("COMPLETED")).status()).toBe(422);
  expect((await change("CONFIRMED")).status()).toBe(200);
  expect((await change("CHECKED_IN")).status()).toBe(409);
  expect((await change("CANCELLED")).status()).toBe(200);
  expect(await slots()).toContain(visit.startsAt);
  expect((await book("demo-patient-8")).status()).toBe(201);
  expect((await change("CONFIRMED")).status()).toBe(409);
  const list = await (
    await api.get(
      "/api/appointments?date=" +
        tomorrow +
        "&doctorId=" +
        doctorId +
        "&status=BOOKED&q=anika",
    )
  ).json();
  expect(
    list.data.some((v: { reason: string }) => v.reason === marker),
  ).toBeTruthy();
});

test("same-day arrival checks in once and cannot be cancelled", async ({
  page,
}) => {
  const headers = await signIn(page, "RECEPTION");
  const id = randomUUID();
  // Make the arrival independent of test execution time, including after the final daily slot.
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(
      `INSERT INTO "Appointment" (id,"doctorId","patientId",department,"startsAt",reason,status,"updatedAt")
      VALUES ($1,'demo-cardiology','demo-patient-7','Cardiology',$2,$3,'CONFIRMED',now())`,
      [id, today + "T14:00:00+05:30", marker],
    );
  } finally {
    await client.end();
  }
  await page.goto("/appointments?q=Ishaan");
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await expect(page.getByText(/Checked-in · Ishaan/)).toBeVisible();
  const url = "/api/appointments/" + id;
  expect(
    (
      await page.request.patch(url, { headers, data: { status: "CANCELLED" } })
    ).status(),
  ).toBe(409);
  expect((await (await page.request.get(url)).json()).data.status).toBe(
    "CHECKED_IN",
  );
});

test("Doctor sees only assigned appointments, doctor profile and patient records", async ({
  page,
}) => {
  const headers = await signIn(page, "DOCTOR");
  const api = page.request;
  expect(
    (await (await api.get("/api/doctors")).json()).data.map(
      (d: { id: string }) => d.id,
    ),
  ).toEqual([doctorId]);
  expect((await api.get("/api/doctors/demo-cardiology")).status()).toBe(404);
  expect((await api.get("/api/appointments/demo-visit-2")).status()).toBe(200);
  expect((await api.get("/api/appointments/demo-visit-4")).status()).toBe(404);
  expect((await api.get("/api/patients/demo-patient-4")).status()).toBe(404);
  expect((await api.get("/api/patients/demo-patient-2")).status()).toBe(200);
  expect(
    (await (await api.get("/api/appointments?doctorId=demo-cardiology")).json())
      .data,
  ).toEqual([]);
  expect(
    (
      await api.post("/api/appointments", { headers, data: appointment })
    ).status(),
  ).toBe(403);
  expect(
    (
      await api.patch("/api/appointments/demo-visit-2", {
        headers,
        data: { status: "CANCELLED" },
      })
    ).status(),
  ).toBe(403);
});
