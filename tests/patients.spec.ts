import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

const marker = randomUUID();
const patient = {
  fullName: "Sam Demo",
  gender: "OTHER",
  dateOfBirth: "1992-04-13",
  address: "Test Lane " + marker,
  emergencyName: "Alex Demo",
  phone: "+1 (202) 555-0182",
  emergencyPhone: "2025550183",
};
async function signIn(page: Page, role: "ADMIN" | "RECEPTION" | "DOCTOR") {
  await page.goto("/login");
  await page.getByLabel("Work email").fill(role.toLowerCase() + "@hims.test");
  await page
    .locator("#password")
    .fill(process.env["SEED_" + role + "_PASSWORD"]!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Hospital workspace" }),
  ).toBeVisible();
  return { Origin: new URL(page.url()).origin };
}
test.afterAll(async () => {
  // Only rows tagged with this worker's random marker belong to this test.
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('DELETE FROM "Patient" WHERE address = $1', [
      patient.address,
    ]);
  } finally {
    await client.end();
  }
});

test("Reception registers, updates and retrieves a patient on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, "RECEPTION");
  await page.getByRole("link", { name: "Patients" }).click();
  await page.getByRole("link", { name: "Register patient" }).click();
  await page.getByRole("button", { name: "Register patient" }).click();
  await expect(page.getByText("Enter an address.")).toBeVisible();
  await page.getByLabel("Full name").fill(patient.fullName);
  await page.getByLabel("Phone number").fill("+1 (202) 555-0185");
  await page.getByLabel("Date of birth").fill(patient.dateOfBirth);
  await page.getByLabel("Gender").selectOption(patient.gender);
  await page.getByLabel("Address").fill(patient.address);
  await page.getByLabel("Contact name").fill(patient.emergencyName);
  await page.getByLabel("Emergency phone").fill(patient.emergencyPhone);
  await page.getByRole("button", { name: "Register patient" }).click();
  const confirmation = page.getByText(/Patient registered. UHID H-\d+/);
  await expect(confirmation).toBeVisible();
  const uhid = (await confirmation.innerText()).match(/H-\d+/)![0];
  await expect(page.getByText("+12025550185")).toBeVisible();
  await page.getByRole("button", { name: "Edit patient" }).click();
  await page.getByLabel("Full name").fill("Sam Updated");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Patient details updated.")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Sam Updated" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Billing" }).click();
  await expect(page.getByText("No bills recorded.")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Patients" }).click();
  await page.getByLabel("Search patients").fill(uhid);
  await expect(page.getByText("1 patient", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Sam Updated/ }).click();
  await expect(page.getByText("UHID " + uhid, { exact: true })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Patients" }).click();
  await expect(page.getByLabel("Search patients")).toHaveValue(uhid);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("simultaneous registrations, literal search, pagination and stale edit protection", async ({
  page,
}) => {
  const headers = await signIn(page, "ADMIN");
  const api = page.request;
  const requests = await Promise.all(
    Array.from({ length: 4 }, () =>
      api.post("/api/patients", { data: patient, headers }),
    ),
  );
  for (const r of requests) expect(r.status()).toBe(201);
  const records = await Promise.all(
    requests.map(async (r) => (await r.json()).data),
  );
  expect(new Set(records.map((r) => r.uhid)).size).toBe(4);
  const record = records[0];
  const url = "/api/patients/" + record.id;
  for (const q of ["sam demo", "202-555-0182", record.uhid.toLowerCase()]) {
    const { data, meta } = await (
      await api.get("/api/patients", {
        params: { q, gender: "OTHER", pageSize: 1 },
      })
    ).json();
    expect(data).toHaveLength(1);
    expect(data[0]).not.toHaveProperty("emergencyName");
    expect(meta.total).toBe(q.startsWith("h-") ? 1 : 4);
  }
  const second = await (
    await api.get("/api/patients?q=sam+demo&pageSize=2&page=2")
  ).json();
  expect(second.data).toHaveLength(2);
  expect((await (await api.get("/api/patients?q=%25")).json()).data).toEqual(
    [],
  );
  const conditional = { ...headers, "If-Match": '"' + record.updatedAt + '"' };
  const changed = await api.patch(url, {
    headers: conditional,
    data: { fullName: "Sam Edited" },
  });
  expect(changed.status()).toBe(200);
  expect((await changed.json()).data.uhid).toBe(record.uhid);
  expect(
    (
      await api.patch(url, {
        headers: conditional,
        data: { fullName: "Sam Stale" },
      })
    ).status(),
  ).toBe(409);
  expect((await (await api.get(url)).json()).data.fullName).toBe("Sam Edited");
});

test("invalid, unauthenticated and cross-origin requests fail safely", async ({
  page,
}) => {
  const api = page.request;
  expect((await api.get("/api/patients")).status()).toBe(401);
  expect((await api.post("/api/patients", { data: patient })).status()).toBe(
    401,
  );
  const headers = await signIn(page, "RECEPTION");
  expect(
    (
      await api.post("/api/patients", {
        data: patient,
        headers: { Origin: "https://example.test" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (await api.post("/api/patients", { data: "{", headers })).status(),
  ).toBe(400);
  for (const invalid of [
    { phone: "invalid" },
    { dateOfBirth: "2100-01-01" },
    { dateOfBirth: "2025-02-29" },
    { uhid: "H-1" },
    { address: " " },
    { gender: "invalid" },
  ]) {
    expect(
      (
        await api.post("/api/patients", {
          data: { ...patient, ...invalid },
          headers,
        })
      ).status(),
    ).toBe(422);
  }
  expect((await api.get("/api/patients?pageSize=101")).status()).toBe(422);
  expect((await api.get("/api/patients/not-an-id")).status()).toBe(404);
  expect(
    (
      await api.patch("/api/patients/demo-patient-1", {
        data: { uhid: "H-1" },
        headers,
      })
    ).status(),
  ).toBe(422);
  const info = await (await api.get("/api/patients/demo-patient-1")).json();
  expect(info.data).not.toHaveProperty("notes");
  expect(info.data).not.toHaveProperty("consultations");
});

test("Doctor cannot enumerate or edit unassigned records", async ({ page }) => {
  const headers = await signIn(page, "DOCTOR");
  const api = page.request;
  const url = "/api/patients/demo-patient-1";
  expect((await (await api.get("/api/patients?q=Nisha")).json()).data).toEqual(
    [],
  );
  expect((await api.get(url)).status()).toBe(404);
  expect(
    (await api.post("/api/patients", { headers, data: patient })).status(),
  ).toBe(403);
  expect(
    (
      await api.patch(url, { headers, data: { fullName: "Forbidden" } })
    ).status(),
  ).toBe(403);
  await page.goto("/patients");
  await expect(page.getByText("No assigned patients")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Register patient" }),
  ).toHaveCount(0);
  await page.goto("/patients/demo-patient-1");
  await expect(page.getByText("Record unavailable")).toBeVisible();
});
