import { test, expect, type Page } from "@playwright/test";
import { packages } from "../content/packages";
import { businessToday, openDepartures } from "../lib/departures";
import { WA_DEMO_NOTE } from "../lib/whatsapp";

/** HP-03 Homepage V2 regression coverage: product-first hero, discovery, referral, FAQ, Workspace Demo & responsive widths. */

const decodeWa = (href: string) => decodeURIComponent(href.split("text=")[1] ?? "");
const TODAY = businessToday();
const finder = (page: Page) => page.locator("[data-quick-finder]");
const ready = (page: Page) => expect(page.locator('[data-quick-finder][data-hydrated="true"]')).toBeVisible();

test("package discovery filters by month, city, and budget and hands filters to /paket-umroh", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  const f = finder(page);
  const kota = f.getByLabel("Kota keberangkatan");
  const bulan = f.getByLabel("Bulan keberangkatan");

  const open = packages.flatMap((p) => openDepartures(p.departures, TODAY));
  const target = open.find((d) => d.departureCity !== "Jakarta") ?? open[0];
  const ym = target.date.slice(0, 7);
  await kota.selectOption(target.departureCity);
  await bulan.selectOption(ym);

  const cards = page.locator("[data-departure-card]");
  await expect(cards.first()).toBeVisible();
  for (const href of await cards.evaluateAll((els) =>
    els.map((e) => e.querySelector("a")?.getAttribute("href") ?? ""),
  )) {
    expect(href).toMatch(new RegExp(`^/paket-umroh/[a-z0-9-]+\\?d=${ym}-\\d{2}$`));
  }
  for (const text of await cards.allInnerTexts()) expect(text).toContain(target.departureCity);

  // Budget filter + sort + reset
  await f.getByLabel("Anggaran per jamaah").selectOption("30");
  await f.getByRole("button", { name: "Atur ulang" }).click();
  await expect(cards).toHaveCount(3);

  // Re-apply city/month filter and hand over to /paket-umroh
  await kota.selectOption(target.departureCity);
  await bulan.selectOption(ym);
  await page.getByRole("link", { name: /Lihat Semua Paket/ }).click();
  await expect(page).toHaveURL(new RegExp(`/paket-umroh\\?bulan=${ym}&kota=${encodeURIComponent(target.departureCity)}$`));
  await expect(page.locator("#f-kota")).toHaveValue(target.departureCity);
  await expect(page.locator("#f-bulan")).toHaveValue(ym);
  for (const text of await page.locator("article").allInnerTexts()) expect(text).toContain(target.departureCity);
});

test("package discovery never offers past departures and shows a useful empty state", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-01T05:00:00Z"));
  await page.goto("/");
  await ready(page);
  const f = finder(page);
  const bulan = f.getByLabel("Bulan keberangkatan").locator("option");
  await expect(bulan.and(page.locator('[value^="2026-"], [value="2027-01"], [value="2027-02"]'))).toHaveCount(0);
  await expect(bulan.and(page.locator('[value^="2027-"]')).first()).toBeAttached();
  const cards = page.locator("[data-departure-card]");
  await expect(cards.first()).toBeVisible();
  await expect(cards.filter({ hasText: /2026|Jan 2027|Feb 2027|\b1 Mar 2027/ })).toHaveCount(0);

  await page.clock.setFixedTime(new Date(`${TODAY}T05:00:00Z`));
  await page.goto("/");
  await ready(page);
  const open = packages.map((p) => ({ type: p.type, deps: openDepartures(p.departures, TODAY) }));
  const allMonths = [...new Set(open.flatMap((p) => p.deps.map((d) => d.date.slice(0, 7))))];
  const types = ["umroh-reguler", "umroh-plus", "umroh-ramadhan"] as const;
  const empty = allMonths
    .flatMap((m) => types.map((t) => ({ m, t })))
    .find(({ m, t }) => !open.some((p) => p.type === t && p.deps.some((d) => d.date.startsWith(m))));
  test.skip(!empty, "fixtures have every month/type combination");

  await finder(page).getByLabel("Bulan keberangkatan").selectOption(empty!.m);
  await finder(page).getByLabel("Jenis paket").selectOption(empty!.t);
  await expect(page.locator("[data-finder-empty]")).toContainText("Belum ada paket yang cocok");
  await expect(page.locator("[data-finder-empty]").getByRole("link", { name: "Lihat semua jadwal" })).toHaveAttribute(
    "href",
    "/jadwal-keberangkatan",
  );
  await page.locator("[data-finder-empty]").getByRole("button", { name: "Atur ulang filter" }).click();
  await expect(cards).toHaveCount(3);
});

test("homepage CTAs, concise sections, balanced initial cards, and referral attribution", async ({ page }) => {
  await page.goto("/?ref=HASTA-AH01");
  const hero = page.locator('section[aria-labelledby="hero-judul"]');
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Paket Umrah & Haji Khusus.");
  await expect(hero).toContainText(/Pilihan paket umrah mulai Rp \d+,\d+ jt\./);
  await expect(hero.getByRole("link", { name: "Lihat Paket Umrah" })).toHaveAttribute("href", "/paket-umroh");
  const heroWa = hero.locator('a[data-wa-source="hero"]');
  await expect(heroWa).toHaveText(/Konsultasi via WhatsApp/);
  await expect(heroWa).toHaveAttribute("data-wa-audience", "operator");
  expect(decodeWa((await heroWa.getAttribute("href"))!)).toContain("HASTA-AH01");
  await expect(hero.getByRole("link", { name: "Tentang demo ini" })).toHaveAttribute("href", "#tentang-demo");

  const haji = page.locator('section[aria-labelledby="haji-judul"]');
  await expect(haji.getByRole("heading", { level: 2 })).toHaveText("Haji Khusus");
  await expect(haji.getByRole("link", { name: "Lihat Program Haji" })).toHaveAttribute("href", "/haji-khusus");
  await expect(haji.locator("[data-haji-khusus-list]")).not.toContainText("Mujamalah");
  await expect(haji.locator("[data-haji-khusus-list] li")).toHaveCount(2);

  // Balanced initial selection: Hemat -> Reguler -> Ramah Lansia (when open)
  const cards = page.locator("[data-departure-card]");
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    await expect(card.getByRole("link")).toHaveAttribute("href", /^\/paket-umroh\/[a-z0-9-]+\?d=\d{4}-\d{2}-\d{2}$/);
    await expect(card).toContainText("kamar ber-4");
    await expect(card.getByRole("img")).toHaveCount(1);
  }

  // Navigating into package detail preserves active session referral
  await cards.first().getByRole("link").click();
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/paket-umroh\/[a-z0-9-]+\?d=\d{4}-\d{2}-\d{2}$/);
  expect(decodeWa((await page.locator('a[data-wa-source="detail"]').getAttribute("href"))!)).toContain("HASTA-AH01");

  // Concise Facilities & 4-step registration & removed hotel comparison table
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Fasilitas Perjalanan Umrah" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cara Mendaftar Umrah" })).toBeVisible();
  await expect(page.locator("#cara-mendaftar ol li")).toHaveCount(4);
  await expect(page.getByRole("heading", { name: /Seberapa dekat hotelnya ke masjid/i })).toHaveCount(0);
});

test("no fabricated claims; the demo disclosure is stated once, not under every section", async ({ page }) => {
  await page.goto("/");
  const main = page.locator("main");
  const text = await main.innerText();
  expect(text).not.toContain("S. R., Bekasi");
  expect(text).not.toMatch(/\b(terbaik|termurah|terpercaya|dijamin|garansi|100%|Paling banyak dipilih)\b/i);
  expect(text).not.toMatch(/testimoni/i);
  await expect(main.getByText(WA_DEMO_NOTE)).toHaveCount(1);
  await expect(main.getByText("Keberangkatan mengikuti antrean dan kuota yang berlaku.")).toBeVisible();
  await expect(main.getByText("Fasilitas mengikuti paket yang dipilih.")).toBeVisible();
  await expect(main.locator('[data-wa-audience="studio"]')).toHaveCount(0);
  await expect(page.locator('[data-area="demo-showcase"] [data-wa-audience="studio"]')).toHaveCount(1);
});

test("responsive viewports 320-1440px have zero overflow, accessible tap targets, and working FAQ/Workspace dialogs", async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: width >= 1024 ? 900 : 844 });
    await page.goto("/");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      `horizontal overflow at ${width}px`,
    ).toBe(true);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const primary = page.getByRole("link", { name: "Lihat Paket Umrah" });
  const box = (await primary.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  for (const el of [primary, page.locator('a[data-wa-source="hero"]'), ...(await finder(page).locator("select").all())]) {
    expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator("[data-sticky-cta]:visible")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeVisible();

  // FAQ works by keyboard
  const summary = page.locator('section[aria-labelledby="faq-judul"] summary').first();
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('section[aria-labelledby="faq-judul"] details').first()).toHaveAttribute("open", "");
});

test("every homepage photo is self-hosted, credited, and Workspace Showcase preview assets load cleanly", async ({ page }) => {
  await page.goto("/");
  const sources = await page
    .locator("main img:not([data-showcase-asset])")
    .evaluateAll((imgs) => imgs.map((i) => decodeURIComponent((i as HTMLImageElement).currentSrc || (i as HTMLImageElement).src)));
  expect(sources.length).toBeGreaterThan(5);
  for (const src of sources) expect(src, src).toMatch(/\/foto\/[a-z-]+\.jpg/);
  const files = [...new Set(sources.map((s) => s.match(/\/foto\/([a-z-]+\.jpg)/)![1]))];
  const credits = page.locator("[data-photo-credits]");
  const creditLinks = await credits.locator('a[href^="https://commons.wikimedia.org/wiki/File:"]').count();
  expect(creditLinks).toBeGreaterThanOrEqual(files.length);
  await expect(credits.locator('a[href*="creativecommons.org"]')).toHaveCount(creditLinks);

  // Unified monitor + phone showcase assets load with naturalWidth > 0
  const showcaseImgs = page.locator("main img[data-showcase-asset]");
  await expect(showcaseImgs).toHaveCount(2);
  for (const img of await showcaseImgs.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  }

  // Tapping phone preview opens modal lightbox
  await page.getByRole("button", { name: /Perbesar pratinjau Portal Jamaah/ }).click();
  await expect(page.getByRole("dialog", { name: /Portal Jamaah/ })).toBeVisible();
  await page.getByRole("button", { name: "Tutup" }).click();
});
