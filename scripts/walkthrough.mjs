// Creates one persistent fictional encounter using only the application UI.
// Run against an isolated, seeded demo with an open slot today and a standard bed.
import { chromium, expect } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { parse } from "dotenv";

const hosted = process.argv.includes("--hosted");
const mobile = process.argv.includes("--mobile");
const baseURL = hosted
  ? "https://hims-parampreet-demo.vercel.app"
  : "http://127.0.0.1:3180";
const credentials = parse(readFileSync(hosted ? ".env.reviewer" : ".env"));
const output =
  "test-results/journey-" +
  (hosted ? "hosted" : "local") +
  (mobile ? "-mobile" : "");
mkdirSync(output, { recursive: true });
const width = mobile ? 360 : 1360;
const name = mobile ? "Riya Malhotra" : "Ananya Sen";
const browser = await chromium.launch();
const page = await browser.newPage({
  baseURL,
  viewport: { width, height: 920 },
});
page.setDefaultTimeout(18000);
const button = (name) => page.getByRole("button", { name, exact: true });
const link = (name) => page.getByRole("link", { name, exact: true });
const field = (name) => page.getByLabel(name, { exact: true });
const text = (value) => page.getByText(value, { exact: true });
async function capture(scene) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo(0, 0);
  });
  await page.mouse.move(1, 1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  await page.screenshot({
    path: output + "/" + scene + ".png",
    fullPage: true,
  });
  console.log(scene);
}
async function data(path) {
  const response = await page.request.get("/api/" + path);
  expect(response.status()).toBe(200);
  return (await response.json()).data;
}
async function login() {
  await page.goto("/login");
  await field("Work email").fill("admin@hims.test");
  await page.locator("#password").fill(credentials.SEED_ADMIN_PASSWORD);
  await button("Sign in").click();
  await page.getByRole("heading", { name: "Today’s queue" }).waitFor();
}
try {
  await login();
  const initial = await data("dashboard");
  const slots = await data(
    "doctors/demo-general-medicine/slots?date=" + initial.date,
  );
  if (!slots.length) throw Error("No remaining slots today in IST.");
  const bed = (await data("beds?status=AVAILABLE&wardId=ward-general"))[0];
  if (!bed) throw Error("No available General ward bed.");
  await capture("00-dashboard");
  await link("Register patient").click();
  for (const [label, value] of Object.entries({
    "Full name": name,
    "Phone number": "+12025550171",
    "Date of birth": "1994-08-17",
    Address: "12 Garden Road, Demo Heights, Sample City",
    "Contact name": "Kiran Sen",
    "Emergency phone": "+12025550174",
  }))
    await field(label).fill(value);
  await field("Gender").selectOption("FEMALE");
  await button("Register patient").click();
  const notice = page.getByText(/Patient registered. UHID H-\d+/);
  await notice.waitFor();
  const uhid = (await notice.textContent()).match(/H-\d+/)[0];
  const patientId = new URL(page.url()).pathname.split("/").at(-1);
  await capture("01-registered");
  await link("Book appointment").click();
  await page
    .getByRole("region", { name: "Open slots" })
    .getByRole("button", { name: /^\d\d:\d\d$/ })
    .first()
    .click();
  await field("Reason for visit").fill("Follow-up review");
  await button("Book appointment").click();
  await page.getByText(/Appointment booked/).waitFor();
  await field("Patient").fill(uhid);
  const row = page.getByRole("listitem").filter({ hasText: uhid });
  await row.getByRole("button", { name: "Confirm", exact: true }).click();
  await row.getByRole("button", { name: "Check in" }).click();
  await row.getByRole("link", { name: "Start consultation" }).waitFor();
  await capture("02-checked-in");
  await row.getByRole("link", { name: "Start consultation" }).click();
  const notes = {
    symptoms: "Reported tiredness during the fictional visit.",
    diagnosis: "Fatigue (demo case)",
    notes:
      "Reviewed the fictional history and recorded a short observation stay.",
    advice: "Demo follow-up information shared.",
  };
  for (const [key, value] of Object.entries(notes))
    await page.locator('[name="' + key + '"]').fill(value);
  await button("Add item").click();
  for (const [key, value] of Object.entries({
    medicine: "Sample tablet A",
    dose: "Demo dose",
    frequency: "Demo schedule",
    duration: "Demo course",
  }))
    await page.locator('[name="prescription.0.' + key + '"]').fill(value);
  await button("Complete visit").click();
  await button("Save and complete").click();
  await link("Admit patient").waitFor();
  await capture("03-consultation");
  await link("Admit patient").click();
  await field("Reason for admission").fill(
    "Short observation after the demo consultation",
  );
  await page
    .getByRole("combobox", { name: "Ward", exact: true })
    .selectOption("ward-general");
  await page
    .getByRole("button", { name: new RegExp("^" + bed.number + " ") })
    .click();
  await capture("04-bed-selection");
  page.once("dialog", (d) => d.accept());
  await button("Confirm admission").click();
  await page.getByRole("heading", { name: /^Admission IP-/ }).waitFor();
  await text("Occupied").waitFor();
  const stayId = new URL(page.url()).pathname.split("/").at(-1);
  const stay = await data("admissions/" + stayId);
  expect(stay.patient.id).toBe(patientId);
  expect(stay.bed.status).toBe("OCCUPIED");
  expect(stay.bed.id).toBe(bed.id);
  expect(stay.consultation.appointmentId).toBeTruthy();
  await capture("05-admitted");
  await link("View bill").click();
  const rate = page.getByRole("combobox", { name: "Charge", exact: true });
  for (const id of ["rate-standard", "rate-consultation"]) {
    await rate.selectOption(id);
    if (id === "rate-standard") await field("Days").fill("2");
    await button("Add charge").click();
    await button("Confirm charge").click();
    await text("Charge added.").waitFor();
  }
  const due = text("Outstanding balance").locator("..");
  await expect(due).toContainText("₹3,000.00");
  await field("Amount (₹)").fill("1000");
  await button("Record payment").click();
  await button("Confirm payment").click();
  await expect(due).toContainText("₹2,000.00");
  await text("Payment recorded.").waitFor();
  await capture("06-partial-payment");
  await link("Admission").click();
  await link("Prepare discharge").click();
  for (const [label, value] of Object.entries({
    Diagnosis: notes.diagnosis,
    "Discharge summary":
      "Observation stay completed. Demo visit notes reviewed.",
    Advice: "Sample instructions recorded for this fictional discharge.",
    "Follow-up": "Demo review in one week.",
  }))
    await field(label).fill(value);
  await button("Save discharge draft").click();
  await link("Record payment").waitFor();
  await expect(button("Finalise discharge")).toBeDisabled();
  const pending = await data("dashboard");
  expect(pending.pendingPaise).toBe(initial.pendingPaise + 200000);
  expect(pending.occupied).toBe(initial.occupied + 1);
  expect(pending.admissions).toBe(initial.admissions + 1);
  await page.reload();
  await page.getByText(/Discharge blocked. Settle/).waitFor();
  await capture("07-blocked");
  await link("Record payment").click();
  await page.getByRole("button", { name: /Use full balance/ }).click();
  await page
    .getByRole("combobox", { name: "Payment mode" })
    .selectOption("UPI");
  await field("Reference (optional)").fill("Demo UPI receipt");
  await button("Record payment").click();
  await button("Confirm payment").click();
  await link("Return to discharge").click();
  await button("Finalise discharge").click();
  await button("Confirm discharge").click();
  await page.getByText(/was released and the bill was closed/).waitFor();
  await capture("08-discharged");
  await link("Bed board").click();
  await page
    .getByLabel("Change status of bed " + bed.number, { exact: true })
    .waitFor();
  await capture("09-bed-board");
  await button("Sign out").click();
  await page.waitForURL("**/login");
  await login();
  const final = await data("dashboard");
  expect(final.patients).toBe(initial.patients + 1);
  expect(final.appointments).toBe(initial.appointments + 1);
  for (const key of ["occupied", "available", "admissions", "pendingPaise"])
    expect(final[key]).toBe(initial[key]);
  expect((await data("admissions/" + stayId)).status).toBe("DISCHARGED");
  const bill = await data("bills/" + stay.bill.id);
  expect(bill.balancePaise).toBe(0);
  expect(bill.closedAt).toBeTruthy();
  expect(
    (await data("beds?status=AVAILABLE")).some((b) => b.id === bed.id),
  ).toBe(true);
  await page.goto("/patients/" + patientId + "?section=discharges");
  await page.getByRole("link", { name: /Discharged/ }).waitFor();
  await capture("10-history");
  await button("Sign out").click();
  await page.waitForURL("**/login");
  console.log(
    "Verified",
    uhid,
    "IP-" + stay.number,
    "bill",
    bill.number,
    "bed",
    bed.number,
  );
} finally {
  await browser.close();
}
