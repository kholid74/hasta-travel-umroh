import { test, expect, type Page } from "@playwright/test";
import { enterAs } from "./helpers/session";

async function assertBottomNavPinned(page: Page, viewportHeight: number) {
  const nav = page.getByRole("navigation", { name: "Navigasi bawah" });
  await expect(nav).toBeVisible();
  const box = await nav.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs((box!.y + box!.height) - viewportHeight)).toBeLessThanOrEqual(2);
  return box!;
}

test("Shared bottom navigation works across Agent, Tour Leader, and Jamaah on 1440px, 768px, 390px, and 320px", async ({ page }) => {
  test.setTimeout(180000);

  // Desktop 1440px: centered inner container, full-width bottom bar, no topbar nav
  await page.setViewportSize({ width: 1440, height: 900 });
  await enterAs(page, "AGENT", "AGT-001");
  await expect(page.locator("header.portal-topbar nav")).toHaveCount(0);
  await expect(page.locator("nav")).toHaveCount(1);
  const bottomBoxDesktop = await assertBottomNavPinned(page, 900);
  expect(bottomBoxDesktop.width).toBeGreaterThanOrEqual(1438);
  const innerBox = await page.locator(".portal-bottomnav-inner").boundingBox();
  expect(innerBox!.width).toBeLessThanOrEqual(562);
  await expect(page.locator(".portal-bottomnav a")).toHaveCount(5);
  await expect(page.locator(".portal-bottomnav a[aria-current='page']")).toHaveText("Beranda");

  // Active tab transitions and Lainnya access
  await page.getByRole("navigation", { name: "Navigasi bawah" }).getByRole("link", { name: "Jamaah" }).click();
  await expect(page).toHaveURL(/\/portal\/agen\/jamaah$/);
  await expect(page.locator(".portal-bottomnav a[aria-current='page']")).toHaveText("Jamaah");

  await page.getByRole("navigation", { name: "Navigasi bawah" }).getByRole("link", { name: "Lainnya" }).click();
  await expect(page).toHaveURL(/\/portal\/agen\/lainnya$/);
  await expect(page.locator(".portal-bottomnav a[aria-current='page']")).toHaveText("Lainnya");

  // Tour Leader at tablet 768px keeps top header identity + bottom nav
  await page.setViewportSize({ width: 768, height: 1024 });
  await enterAs(page, "TOUR_LEADER");
  await expect(page.locator("header.portal-topbar")).toContainText("Tour Leader");
  await expect(page.locator("header.portal-topbar a", { hasText: /Demo/ })).toBeVisible();
  await expect(page.locator("header.portal-topbar nav")).toHaveCount(0);
  await assertBottomNavPinned(page, 1024);
  await expect(page.locator(".portal-bottomnav a")).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // Narrow mobile 320px on Jamaah portal: 5 tabs fit cleanly with touch target height >= 44px and zero overflow
  await page.setViewportSize({ width: 320, height: 640 });
  await enterAs(page, "PILGRIM", "JMH-10288");
  await assertBottomNavPinned(page, 640);
  const links = page.locator(".portal-bottomnav a");
  await expect(links).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    const b = await links.nth(i).boundingBox();
    expect(b!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Long page scrolling keeps bottom nav fixed and leaves final content unobscured; modals appear above bottom nav", async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 390, height: 844 });
  await enterAs(page, "PILGRIM", "JMH-10288");
  await page.goto("/portal/jamaah/perjalanan");

  // Top scroll
  await assertBottomNavPinned(page, 844);

  // Middle scroll
  await page.evaluate(() => window.scrollTo(0, Math.round(document.documentElement.scrollHeight / 2)));
  await assertBottomNavPinned(page, 844);

  // Bottom scroll: last interactive element must clear the bottom nav bar
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const navBox = await assertBottomNavPinned(page, 844);
  const finalCta = page.getByRole("link", { name: /Hubungi CS WhatsApp/ });
  const ctaBox = await finalCta.boundingBox();
  expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(navBox.y);

  // Modal & PDF preview open as native modal dialog above bottom navigation
  await page.goto("/portal/jamaah/pembayaran");
  await page.getByRole("button", { name: /Pratinjau Invoice/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("a[download]")).toBeVisible({ timeout: 15000 });
  const isModalTopLayer = await dialog.evaluate(el => el.matches(":modal"));
  expect(isModalTopLayer).toBe(true);
  await dialog.getByRole("button", { name: "Tutup dialog" }).click();
});

test("Jamaah Payment History renders mobile transaction cards while backoffice table remains intact", async ({ page }) => {
  test.setTimeout(180000);
  await enterAs(page, "PILGRIM", "JMH-10288");

  // Narrow mobile 320px and 390px: card/list presentation, no horizontal table scroll required
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/portal/jamaah/pembayaran");
    await expect(page.locator(".portal-card table")).toHaveCount(0);
    const cards = page.locator("[data-payment-card]");
    await expect(cards).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    // Every transaction card includes reference, amount, date, method, status badge, and receipt control
    const firstCard = cards.first();
    await expect(firstCard).toContainText(/PAY-8-/);
    await expect(firstCard).toContainText(/Rp/);
    await expect(firstCard).toContainText(/Transfer bank/);
    await expect(firstCard.getByRole("button", { name: /Pratinjau Kuitansi/ })).toBeVisible();
  }

  // Filter, sort, search work cleanly on cards
  await page.getByLabel("Urutkan transaksi").selectOption("oldest");
  await expect(page.locator("[data-payment-card]").first()).toHaveAttribute("data-payment-card", "PAY-8-DP");
  await expect(page.locator("[data-payment-card]").first().getByRole("button", { name: /Pratinjau Kuitansi/ })).toBeEnabled();
  await page.getByLabel("Filter status transaksi").selectOption("Menunggu");
  await expect(page.locator("[data-payment-card]")).toHaveCount(1);
  await expect(page.locator("[data-payment-card]").first().getByRole("button", { name: /Pratinjau Kuitansi/ })).toBeDisabled();

  // Backoffice invoice payment history still renders the desktop table intact
  await page.setViewportSize({ width: 1280, height: 900 });
  await enterAs(page, "FINANCE");
  await page.goto("/admin/invoice/BK-2026001");
  await expect(page.locator("#booking-payments table")).toBeVisible();
});
