import { expect, type Page } from "@playwright/test";
export async function signIn(
  page: Page,
  role: "ADMIN" | "RECEPTION" | "DOCTOR",
) {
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
