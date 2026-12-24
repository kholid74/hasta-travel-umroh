import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { company } from "../content/company";
import { enterAs } from "./helpers/session";

const SCREENSHOT_DIR = path.join(process.cwd(), "docs", "ht_pg_03", "screenshots");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("HT-PG-03 Pricing Guide & Domain Migration", () => {
  test("pricing-guide returns HTTP 200 with noindex, nofollow, exact design, CTAs, and FAQ", async ({ page, request }) => {
    const res = await request.get("/pricing-guide");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/html");
    const xRobots = res.headers()["x-robots-tag"] ?? "";
    expect(xRobots).toContain("noindex");
    expect(xRobots).toContain("nofollow");

    const headRes = await request.head("/pricing-guide");
    expect(headRes.status()).toBe(200);
    expect(headRes.headers()["x-robots-tag"] ?? "").toContain("noindex");
    expect(headRes.headers()["x-robots-tag"] ?? "").toContain("nofollow");

    await page.setViewportSize({ width: 1440, height: 900 });
    const navRes = await page.goto("/pricing-guide");
    expect(navRes?.status()).toBe(200);

    // Meta robots check
    const robotsMeta = await page.locator('meta[name="robots"]').getAttribute("content");
    expect(robotsMeta).toBe("noindex, nofollow");

    // Title and hero
    await expect(page).toHaveTitle("Panduan Harga Umroh & Haji — Kalsara");
    await expect(page.locator("h1")).toContainText("Teknologi yang mendukung setiap perjalanan ibadah.");

    // Zero Hasta public navigation / footer / mobile bar leakage
    await expect(page.locator('a[href="/admin/login"]')).toHaveCount(0);
    await expect(page.locator("[data-area='demo-showcase']")).toHaveCount(0);
    await expect(page.locator("[data-sticky-hide]")).toHaveCount(0);

    // Pricing tiers and approved prices
    await expect(page.locator("#paket .plan")).toHaveCount(3);
    await expect(page.locator("#paket")).toContainText("Essential");
    await expect(page.locator("#paket")).toContainText("Rp3,5–5 juta");
    await expect(page.locator("#paket")).toContainText("Professional");
    await expect(page.locator("#paket")).toContainText("Rp6–10 juta");
    await expect(page.locator("#paket")).toContainText("Advanced");
    await expect(page.locator("#paket")).toContainText("Rp15 juta");

    // Verify all WhatsApp CTAs match company.whatsapp configuration
    const waLinks = page.locator('a[href^="https://wa.me/"]');
    await expect(waLinks).toHaveCount(5);
    const hrefs = await waLinks.evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
    for (const href of hrefs) {
      expect(href.startsWith(`https://wa.me/${company.whatsapp}?text=`)).toBe(true);
    }

    // Verify FAQ expand/collapse
    const firstFaq = page.locator(".faq details").first();
    await expect(firstFaq).not.toHaveAttribute("open", "");
    await firstFaq.locator("summary").click();
    await expect(firstFaq).toHaveAttribute("open", "");
    await expect(firstFaq.locator("p")).toBeVisible();
    await firstFaq.locator("summary").click();
    await expect(firstFaq).not.toHaveAttribute("open", "");

    // Open first FAQ briefly for visual check, then close? Capture closed default full page + open FAQ
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "pricing-guide-1440-fold.png"), fullPage: false });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "pricing-guide-1440-full.png"), fullPage: true });
    await firstFaq.locator("summary").click();
    await firstFaq.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "pricing-guide-faq-open.png"), fullPage: false });

    // Responsive overflow check across breakpoints
    for (const vp of [
      { width: 1440, height: 900, save: false },
      { width: 768, height: 1024, save: true },
      { width: 390, height: 844, save: true },
      { width: 360, height: 800, save: false },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/pricing-guide");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `horizontal overflow at ${vp.width}px`).toBeLessThanOrEqual(0);
      if (vp.save) {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, `pricing-guide-${vp.width}-fold.png`), fullPage: false });
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, `pricing-guide-${vp.width}-full.png`), fullPage: true });
      }
    }
  });

  test("pricing-guide is excluded from public navigation, sitemap.xml, and llms.txt", async ({ page, request }) => {
    const publicRoutes = ["/", "/paket-umroh", "/haji-khusus", "/jadwal-keberangkatan", "/faq", "/tentang", "/kontak"];
    for (const route of publicRoutes) {
      const res = await page.goto(route);
      expect(res?.status(), route).toBe(200);
      const robots = await page.locator('meta[name="robots"]').getAttribute("content");
      expect(robots, `robots meta on ${route}`).toContain("noindex");
      expect(robots, `robots meta on ${route}`).toContain("nofollow");
      await expect(page.locator('a[href*="/pricing-guide"]'), `no pricing-guide link on ${route}`).toHaveCount(0);
    }

    const sitemap = await request.get("/sitemap.xml");
    if (sitemap.status() === 200) {
      expect(await sitemap.text()).not.toContain("pricing-guide");
    } else {
      expect(sitemap.status()).toBe(404);
    }

    const llms = await request.get("/llms.txt");
    if (llms.status() === 200) {
      expect(await llms.text()).not.toContain("pricing-guide");
    } else {
      expect(llms.status()).toBe(404);
    }
  });

  test("public website, demo entry, dashboard, and all portals render cleanly with noindex", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Public home
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex,\s*nofollow/);

    // Demo entry gateway
    await page.goto("/admin/login");
    await expect(page.locator(".gateway[data-ready=true]")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex,\s*nofollow/);

    // Admin dashboard
    await enterAs(page, "SUPERADMIN");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex,\s*nofollow/);

    // Pilgrim portal
    await enterAs(page, "PILGRIM");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex,\s*nofollow/);

    // Tour Leader portal
    await enterAs(page, "TOUR_LEADER");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex,\s*nofollow/);

    // Agent portal (and verify no old domain reference remains in rendered links)
    await enterAs(page, "AGENT");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex,\s*nofollow/);
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toContain("hasta-travel.demo.kalsara.id");
  });
});
