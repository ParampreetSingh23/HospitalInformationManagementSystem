import { test, expect, type Page } from "@playwright/test";
import { stayFixtures, charge, payment } from "./stay-fixtures";
import { signIn } from "./session";

const { setup, sql, marker } = stayFixtures();
const notes = {
  diagnosis: "Observation following a fictional visit",
  summary: "The demo stay and scheduled reviews are complete.",
  advice: "Sample instructions recorded for the demo patient.",
  followUp: "Demo review in one week.",
};
async function fixture(page: Page) {
  const base = await setup(page);
  const { stayId, headers } = base;
  const url = "/api/admissions/" + stayId + "/discharge";
  const put = (values = {}) =>
    page.request.put(url, {
      headers,
      data: { ...notes, dischargeAt: new Date().toISOString(), ...values },
    });
  const close = (totalPaise = 60000, version = 1) =>
    page.request.post(url + "/finalize", {
      headers,
      data: { totalPaise, version },
    });
  const bed = async () =>
    (await sql.query('SELECT status FROM "Bed" WHERE id=$1', [marker])).rows[0]
      .status;
  const stay = async () =>
    (await (await page.request.get("/api/admissions/" + stayId)).json()).data;
  return { ...base, url, put, close, bed, stay };
}
test("Admin saves a draft, settles the balance and releases the bed from the same stay", async ({
  page,
}, info) => {
  const { item, pay, stayId, close, bed, stay, get, patientId } =
    await fixture(page);
  await item(charge("rate-standard", 2));
  await item(charge());
  await pay(payment(100000));
  await page.goto("/admissions/" + stayId);
  await page.getByRole("link", { name: "Prepare discharge" }).click();
  await page.getByLabel("Diagnosis").fill(notes.diagnosis);
  await page.getByLabel("Discharge summary").fill(notes.summary);
  await page.getByLabel("Advice").fill(notes.advice);
  await page.getByLabel("Follow-up").fill(notes.followUp);
  await page.getByRole("button", { name: "Save discharge draft" }).click();
  await expect(
    page.getByText("Discharge pending", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Discharge blocked. Settle ₹2,000.00/),
  ).toBeVisible();
  const finish = page.getByRole("button", {
    name: "Finalise discharge",
    exact: true,
  });
  await expect(finish).toBeDisabled();
  const blocked = await close(300000);
  expect(blocked.status()).toBe(409);
  expect((await blocked.json()).error.code).toBe("BALANCE_DUE");
  expect(await bed()).toBe("OCCUPIED");
  expect((await stay()).status).toBe("DISCHARGE_PENDING");
  await page.reload();
  await expect(page.getByText(notes.summary)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Record payment" }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("discharge-blocked.png"),
    fullPage: true,
  });
  await page.getByRole("link", { name: "Record payment" }).click();
  await page.getByRole("button", { name: /Use full balance/ }).click();
  await page.getByLabel("Payment mode").selectOption("UPI");
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByRole("button", { name: "Confirm payment" }).click();
  await page.getByRole("link", { name: "Return to discharge" }).click();
  await expect(page.getByText(notes.summary)).toBeVisible();
  await expect(finish).toBeEnabled();
  await page.setViewportSize({ width: 360, height: 800 });
  await finish.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("₹3,000.00");
  await expect(dialog).toContainText("Outstanding ₹0.00");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  expect(await bed()).toBe("OCCUPIED");
  await finish.click();
  await dialog.getByRole("button", { name: "Confirm discharge" }).click();
  await expect(
    page.getByText(/was released and the bill was closed/),
  ).toBeVisible();
  expect(await bed()).toBe("AVAILABLE");
  expect((await get()).closedAt).toBeTruthy();
  expect((await stay()).status).toBe("DISCHARGED");
  expect(
    (
      await (
        await page.request.get(
          "/api/admissions?patientId=" + patientId + "&status=CURRENT",
        )
      ).json()
    ).meta.total,
  ).toBe(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 1350, height: 850 });
  await page.screenshot({
    path: info.outputPath("discharge-complete.png"),
    fullPage: true,
  });
  await page.getByRole("link", { name: "Discharge history" }).click();
  await expect(
    page.getByRole("heading", { name: "Discharge history" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Discharged/ }).click();
  await expect(page.getByText(notes.summary)).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit draft" })).toHaveCount(0);
  await page.getByRole("link", { name: "View closed bill" }).click();
  await expect(page.getByText(/bill is closed and read-only/)).toBeVisible();
});
test("Time, required fields, draft revisions and bill changes are checked before finalisation", async ({
  page,
}) => {
  const { put, close, bed, stay, item, pay } = await fixture(page);
  expect((await close()).status()).toBe(409);
  for (const invalid of [
    { diagnosis: "  " },
    { followUp: "" },
    { dischargeAt: "2000-01-01T00:00:00Z" },
    { dischargeAt: new Date(Date.now() + 3600000).toISOString() },
  ]) {
    expect((await put(invalid)).status()).toBe(422);
  }
  expect((await stay()).status).toBe("ADMITTED");
  expect((await put()).status()).toBe(200);
  const empty = await close(0);
  expect(empty.status()).toBe(409);
  expect((await empty.json()).error.code).toBe("EMPTY_BILL");
  expect((await put({ summary: "Updated draft", version: 1 })).status()).toBe(
    200,
  );
  expect((await put({ version: 1 })).status()).toBe(409);
  await item(charge());
  await pay(payment(60000));
  expect((await close()).status()).toBe(409);
  expect((await close(10000, 2)).status()).toBe(409);
  expect(await bed()).toBe("OCCUPIED");
  const final = await close(60000, 2);
  expect(final.status()).toBe(200);
  expect((await final.json()).data.summary).toBe("Updated draft");
});
test("Concurrent finalisation has one winner and cannot release a reassigned bed", async ({
  page,
}) => {
  const { item, pay, put, close, post, bed } = await fixture(page);
  await item(charge());
  await pay(payment(60000));
  await put();
  const results = await Promise.all([close(), close()]);
  expect(results.map((r) => r.status()).sort()).toEqual([200, 409]);
  expect(await bed()).toBe("AVAILABLE");
  const second = await post("patients", {
    fullName: "Terry Demo",
    dateOfBirth: "1990-03-05",
    gender: "OTHER",
    phone: "+12025550187",
    address: marker,
    emergencyName: "Jo Demo",
    emergencyPhone: "+12025550188",
  });
  const patientId = (await second.json()).data.id;
  const reassigned = await post("admissions", {
    patientId,
    doctorId: "demo-general-medicine",
    department: "General Medicine",
    admittedAt: new Date().toISOString(),
    reason: marker,
    bedId: marker,
  });
  expect(reassigned.status()).toBe(201);
  expect((await close()).status()).toBe(409);
  expect((await put({ version: 1 })).status()).toBe(409);
  expect((await item(charge())).status()).toBe(409);
  expect((await pay(payment(1))).status()).toBe(409);
  expect(await bed()).toBe("OCCUPIED");
});
test("Only the assigned Doctor can draft, Reception sees status, only Admin can finalise", async ({
  page,
}) => {
  const { url, put, close, stay, stayId } = await fixture(page);
  async function switchTo(role: "DOCTOR" | "RECEPTION") {
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL("**/login");
    await signIn(page, role);
  }
  await switchTo("DOCTOR");
  expect(
    (
      await page.request.get("/api/admissions/demo-admission-6/discharge")
    ).status(),
  ).toBe(404);
  expect((await put()).status()).toBe(200);
  const data = (await (await page.request.get(url)).json()).data;
  expect(data).not.toHaveProperty("bill");
  expect(data.discharge.diagnosis).toBe(notes.diagnosis);
  expect((await close()).status()).toBe(403);
  await page.goto("/admissions/" + stayId + "/discharge");
  await expect(page.getByText(notes.summary)).toBeVisible();
  await expect(page.getByText(/Final bill #/)).toHaveCount(0);
  await switchTo("RECEPTION");
  expect((await page.request.get(url)).status()).toBe(403);
  expect((await put()).status()).toBe(403);
  expect((await close()).status()).toBe(403);
  const summary = await stay();
  expect(summary.status).toBe("DISCHARGE_PENDING");
  expect(JSON.stringify(summary)).not.toContain(notes.diagnosis);
  await page.goto("/admissions/" + stayId);
  await expect(
    page.getByText("Discharge pending", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Review discharge" }),
  ).toHaveCount(0);
});
test("A charge racing discharge either blocks completion or is rejected after closure", async ({
  page,
}) => {
  const { item, pay, put, close, bed, get } = await fixture(page);
  await item(charge());
  await pay(payment(60000));
  await put();
  const [result, chargeResponse] = await Promise.all([close(), item(charge())]);
  const bill = await get();
  if (result.status() === 200) {
    expect(chargeResponse.status()).toBe(409);
    expect(bill.closedAt).toBeTruthy();
    expect(bill.balancePaise).toBe(0);
    expect(await bed()).toBe("AVAILABLE");
  } else {
    expect(result.status()).toBe(409);
    expect(chargeResponse.status()).toBe(201);
    expect(bill.closedAt).toBeNull();
    expect(bill.balancePaise).toBe(60000);
    expect(await bed()).toBe("OCCUPIED");
  }
});
