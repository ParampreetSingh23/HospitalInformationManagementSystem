import { expect, test } from "@playwright/test";

test("anonymous users must sign in and readiness does not expose data", async ({
  page,
  request,
}) => {
  expect(await (await request.get("/api/health")).json()).toEqual({
    ready: true,
  });
  for (const path of ["/api/me", "/api/staff"]) {
    expect((await request.get(path)).status()).toBe(401);
  }
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("invalid input stays on the form and failed credentials have a generic error", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await page.getByLabel("Work email").fill("admin@hims.test");
  await page.locator("#password").fill("invalid-login");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Email or password is incorrect",
  );
  expect((await page.request.get("/api/me")).status()).toBe(401);
});

for (const [role, width] of [
  ["ADMIN", 1440],
  ["DOCTOR", 768],
  ["RECEPTION", 360],
] as const) {
  test(role + " signs in, has scoped access and logs out", async ({ page }) => {
    const password = process.env["SEED_" + role + "_PASSWORD"];
    if (!password) throw new Error("Missing seed password for " + role);
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/login");
    await page.getByLabel("Work email").fill(role + "@hims.test");
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("heading", { name: "Hospital workspace" }),
    ).toBeVisible();
    await page.reload();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const me = await page.request.get("/api/me");
    expect(me.status()).toBe(200);
    const { data } = await me.json();
    expect(data.role).toBe(role);
    expect(data).not.toHaveProperty("passwordHash");
    expect(Boolean(data.doctorId)).toBe(role === "DOCTOR");
    const staff = await page.request.get("/api/staff");
    expect(staff.status()).toBe(role === "ADMIN" ? 200 : 403);
    expect(await staff.text()).not.toContain("passwordHash");
    await expect(
      page.getByRole("heading", { name: "Staff directory" }),
    ).toHaveCount(role === "ADMIN" ? 1 : 0);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect((await page.request.get("/api/me")).status()).toBe(401);
  });
}
