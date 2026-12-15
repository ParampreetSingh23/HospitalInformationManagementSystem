import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { signIn } from "./session";
import type { Bill } from "../src/features/billing/model";

export function stayFixtures() {
  const sql = new Client({ connectionString: process.env.DATABASE_URL });
  const marker = randomUUID();
  test.beforeAll(() => sql.connect());
  test.afterEach(async () => {
    await sql.query(
      'DELETE FROM "Discharge" WHERE "admissionId" IN (SELECT id FROM "Admission" WHERE reason=$1)',
      [marker],
    );
    const match =
      'SELECT b.id FROM "Bill" b JOIN "Admission" a ON b."admissionId"=a.id WHERE a.reason=$1';
    await sql.query('DELETE FROM "Payment" WHERE "billId" IN (' + match + ")", [
      marker,
    ]);
    await sql.query(
      'DELETE FROM "BillItem" WHERE "billId" IN (' + match + ")",
      [marker],
    );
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
      [marker, "301-" + marker.slice(0, 4).toUpperCase()],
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
    return {
      headers,
      post,
      stayId,
      patientId,
      uhid,
      bill,
      path,
      item,
      pay,
      get,
    };
  }
  return { sql, marker, setup };
}
export const charge = (rateId = "rate-consultation", quantity = 1) => ({
  requestId: randomUUID(),
  rateId,
  quantity,
});
export const payment = (amountPaise: number) => ({
  requestId: randomUUID(),
  amountPaise,
  mode: "UPI",
  reference: "Demo reference",
});
