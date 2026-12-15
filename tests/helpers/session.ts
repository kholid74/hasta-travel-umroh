import { expect, type Page } from "@playwright/test";
import { roles, type UserRole } from "../../content/admin/roles";

export type DemoRoleId = UserRole;

/**
 * Enter the workspace as a demo role through the "Masuk ke Hasta" gateway.
 * Every UI spec uses this helper so the entry mechanism lives in one place.
 * `?switch=1` keeps the gateway visible even when a session already exists.
 */
export async function enterAs(page: Page, role: UserRole = "SUPERADMIN", persona?: string) {
  const def = roles[role];
  await page.goto("/admin/login?switch=1");
  await expect(page.locator(".gateway[data-ready=true]")).toBeVisible();
  const category = def.shell === "portal" ? "Portal" : "Tim kantor";
  await page.getByRole("button", { name: new RegExp(`^${category}`) }).click();
  await page.getByLabel("Masuk sebagai").selectOption(role);
  if (persona) {
    await page.getByLabel("Akun demo").selectOption(persona);
  }
  const cta = def.shell === "portal" ? "Masuk ke portal" : "Masuk ke dashboard";
  await page.getByRole("button", { name: cta, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${def.home}$`));
}
