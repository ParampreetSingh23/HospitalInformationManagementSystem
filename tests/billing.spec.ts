import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { signIn } from "./session";
import type { Bill } from "../src/features/billing/model";

const sql = new Client({ connectionString: process.env.DATABASE_URL });
const marker = randomUUID();
test.beforeAll(() => sql.connect());
test.afterEach(async () => {
  const match =
    'SELECT b.id FROM "Bill" b JOIN "Admission" a ON b."admissionId"=a.id WHERE a.reason=$1';
  await sql.query('DELETE FROM "Payment" WHERE "billId" IN (' + match + ")", [
    marker,
  ]);
  await sql.query('DELETE FROM "BillItem" WHERE "billId" IN (' + match + ")", [
    marker,
  ]);
  await sql.query('DELETE FROM "Bill" WHERE id IN (' + match + ")", [marker]);
  await sql.query('DELETE FROM "Admission" WHERE reason=$1', [marker]);
  await sql.query('DELETE FROM "Patient" WHERE address=$1', [marker]);
  await sql.query('DELETE FROM "Bed" WHERE id=$1', [marker]);
  await sql.query('DELETE FROM "Rate" WHERE description=$1', [marker]);
});
test.afterAll(async () => {
  await sql.end();
});

async function setup(page: Page, role: "ADMIN" | "RECEPTION" = "ADMIN") {
  const headers = await signIn(page, role);
  const post = (path: string, data: unknown) =>
    page.request.post("/api/" + path, { headers, data });
  const patient = await post("patients", {
    fullName: "Avery Demo",
    dateOfBirth: "1980-08-12",
    gender: "OTHER",
    phone: "+12025550172",
    address: marker,
    emergencyName: "Jamie Demo",
    emergencyPhone: "+12025550174",
  });
  expect(patient.status()).toBe(201);
  const { id: patientId, uhid } = (await patient.json()).data;
  await sql.query(
    `INSERT INTO "Bed" (id,"roomId",number,type) VALUES ($1,'room-301',$2,'Standard')`,
    [marker, marker.slice(0, 10)],
  );
  const stay = await post("admissions", {
    patientId,
    doctorId: "demo-general-medicine",
    department: "General Medicine",
    admittedAt: new Date().toISOString(),
    reason: marker,
    bedId: marker,
  });
  expect(stay.status()).toBe(201);
  const { id: stayId, bill } = (await stay.json()).data;
  const path = "bills/" + bill.id;
  const item = (data: unknown) => post(path + "/items", data);
  const pay = (data: unknown) => post(path + "/payments", data);
  const get = async (): Promise<Bill> =>
    (await (await page.request.get("/api/" + path)).json()).data;
  return { headers, post, stayId, patientId, uhid, bill, path, item, pay, get };
}
const charge = (rateId = "rate-consultation", quantity = 1) => ({
  requestId: randomUUID(),
  rateId,
  quantity,
});
const payment = (amountPaise: number) => ({
  requestId: randomUUID(),
  amountPaise,
  mode: "UPI",
  reference: "Demo reference",
});

test("Reception adds bed days and consultation on mobile, pays in two parts and reopens patient billing history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const { stayId, get, bill, uhid } = await setup(page, "RECEPTION");
  await page.goto("/admissions/" + stayId);
  await page.getByRole("link", { name: "View bill" }).click();
  await expect(page.getByText("No charges", { exact: true })).toBeVisible();
  const add = page.getByRole("button", { name: "Add charge" });
  const rate = page.getByRole("combobox", { name: "Charge", exact: true });
  const dialog = page.getByRole("dialog");
  await rate.selectOption("rate-standard");
  await page.getByLabel("Days").fill("2");
  await add.click();
  await expect(dialog).toContainText("₹2,400.00");
  await expect(
    dialog.getByRole("button", { name: "Keep editing" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  expect((await get()).items).toHaveLength(0);
  await add.click();
  await dialog.getByRole("button", { name: "Confirm charge" }).click();
  await expect(page.getByText("Unpaid", { exact: true })).toBeVisible();
  await rate.selectOption("rate-consultation");
  await add.click();
  await dialog.getByRole("button", { name: "Confirm charge" }).click();
  const due = page
    .getByText("Outstanding balance", { exact: true })
    .locator("..");
  await expect(due).toContainText("₹3,000.00");
  const amount = page.getByLabel("Amount (₹)");
  const record = page.getByRole("button", { name: "Record payment" });
  for (const invalid of ["3000.01", "10.001", "1e2", "0"]) {
    await amount.fill(invalid);
    await record.click();
    await expect(page.getByText(/Enter ₹0.01/)).toBeVisible();
  }
  await amount.fill("1000");
  await record.click();
  await expect(dialog).toContainText("₹1,000.00 by Cash");
  await dialog.getByRole("button", { name: "Confirm payment" }).click();
  await expect(due).toContainText("₹2,000.00");
  await expect(page.getByText("Partially paid", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Use full balance/ }).click();
  await page.getByLabel("Payment mode").selectOption("UPI");
  await page.getByLabel("Reference (optional)").fill("Demo UPI 2");
  await record.click();
  await dialog.getByRole("button", { name: "Confirm payment" }).click();
  await expect(due).toContainText("₹0.00");
  await expect(record).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Return to admission" }),
  ).toHaveAttribute("href", "/admissions/" + stayId);
  await expect(page.getByText("UPI · Demo UPI 2")).toBeVisible();
  expect(await get()).toMatchObject({
    subtotalPaise: 300000,
    totalPaise: 300000,
    paidPaise: 300000,
    status: "PAID",
    balancePaise: 0,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: /Avery Demo/ }).click();
  await expect(
    page.getByRole("heading", { name: "Billing history" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: new RegExp("Bill #" + bill.number) }),
  ).toContainText("Paid");
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Billing" })
    .click();
  await page.getByLabel("Find a bill").fill(uhid);
  await page.getByLabel("Payment status").selectOption("PAID");
  await page.getByRole("link", { name: /Avery Demo/ }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Billing", exact: true })
    .click();
  await expect(page.getByLabel("Find a bill")).toHaveValue(uhid);
  await expect(page.getByLabel("Payment status")).toHaveValue("PAID");
});

test("Two concurrent payments cannot overdraw a bill and an identical retry is safe", async ({
  page,
}) => {
  const { item, pay, get } = await setup(page);
  expect((await pay(payment(1))).status()).toBe(409);
  const line = charge("rate-pharmacy", 3);
  const responses = await Promise.all([item(line), item(line)]);
  expect(responses.map((r) => r.status()).sort()).toEqual([200, 201]);
  expect((await item({ ...line, quantity: 2 })).status()).toBe(409);
  expect((await get()).totalPaise).toBe(82650);
  const competing = [payment(82649), payment(82649)];
  const results = await Promise.all(competing.map(pay));
  expect(results.map((r) => r.status()).sort()).toEqual([201, 409]);
  const accepted = competing[results.findIndex((r) => r.ok())];
  expect((await pay(accepted)).status()).toBe(200);
  expect((await pay({ ...accepted, reference: "Changed" })).status()).toBe(409);
  expect((await get()).balancePaise).toBe(1);
  const last = payment(1);
  const both = await Promise.all([pay(last), pay(last)]);
  expect(both.map((r) => r.status()).sort()).toEqual([200, 201]);
  const bill = await get();
  expect(bill.payments).toHaveLength(2);
  expect(bill.items).toHaveLength(1);
  expect(bill).toMatchObject({
    paidPaise: 82650,
    balancePaise: 0,
    status: "PAID",
  });
});

test("Admin rate updates keep historic prices, reject stale checkout and respect deactivation", async ({
  page,
}) => {
  const { item, get, headers } = await setup(page);
  await page.goto("/bills/rates");
  await page.getByLabel("Category").selectOption("LAB");
  await page.getByLabel("Description").fill(marker);
  await page.getByLabel("Unit price").fill("123.45");
  await page.getByRole("button", { name: "Add rate" }).click();
  const edit = page.getByRole("button", { name: "Edit " + marker });
  await expect(edit).toBeVisible();
  const rate = (
    await sql.query('SELECT id FROM "Rate" WHERE description=$1', [marker])
  ).rows[0];
  expect((await item(charge(rate.id))).status()).toBe(201);
  await edit.click();
  await page.getByLabel("Unit price").fill("201.96");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("₹201.96")).toBeVisible();
  expect(
    (await item({ ...charge(rate.id), expectedUnitPaise: 12345 })).status(),
  ).toBe(409);
  expect((await item(charge(rate.id))).status()).toBe(201);
  const bill = await get();
  expect(bill.items.map((i) => i.unitPaise)).toEqual([12345, 20196]);
  expect(bill.totalPaise).toBe(32541);
  expect(
    (
      await page.request.patch("/api/rates/" + rate.id, {
        headers,
        data: { active: false },
      })
    ).status(),
  ).toBe(200);
  expect((await item(charge(rate.id))).status()).toBe(409);
});

test("API rejects tampered amounts, invalid quantities, overpayment and closed bill writes", async ({
  page,
}) => {
  const { bill, item, pay, get, headers, post } = await setup(
    page,
    "RECEPTION",
  );
  expect((await post("rates", {})).status()).toBe(403);
  expect(
    (
      await page.request.patch("/api/rates/rate-standard", {
        headers,
        data: { active: false },
      })
    ).status(),
  ).toBe(403);
  for (const n of [0, -1, 0.25, 1001])
    expect((await item(charge("rate-standard", n))).status()).toBe(422);
  expect((await item({ ...charge(), unitPaise: 1 })).status()).toBe(422);
  expect((await item(charge())).status()).toBe(201);
  for (const n of [0, -1, 1.2])
    expect((await pay(payment(n))).status()).toBe(422);
  expect((await pay(payment(60001))).status()).toBe(409);
  expect((await pay(payment(60000))).status()).toBe(201);
  await sql.query('UPDATE "Bill" SET "closedAt"=now() WHERE id=$1', [bill.id]);
  expect((await item(charge())).status()).toBe(409);
  expect((await pay(payment(1))).status()).toBe(409);
  expect((await get()).balancePaise).toBe(0);
});

test("Doctor cannot read bills or rates or submit a financial entry", async ({
  page,
}) => {
  const headers = await signIn(page, "DOCTOR");
  await expect(page.getByRole("link", { name: "Billing" })).toHaveCount(0);
  for (const path of ["rates", "bills", "bills/example"])
    expect((await page.request.get("/api/" + path)).status()).toBe(403);
  for (const path of ["items", "payments"])
    expect(
      (
        await page.request.post("/api/bills/example/" + path, {
          headers,
          data: {},
        })
      ).status(),
    ).toBe(403);
});
