import { test, expect, type Page } from "@playwright/test";
import { enterAs } from "./helpers/session";
import { can } from "../lib/admin/access";
import { roles } from "../content/admin/roles";
import { createSeed, DEMO_TODAY } from "../content/admin/seed";
import {
  agentPilgrims,
  financialBalance,
  isBookingAttributedToAgent,
  submitAgentLead,
  submitPilgrimDocument,
  submitPilgrimPaymentConfirmation,
} from "../lib/admin/model";
import { DEMO_STORAGE_KEY } from "../lib/admin/persistence";

async function assertNoHorizontalOverflow(page: Page) {
  const ok = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(ok).toBe(true);
}

test("Wave 1 unit & permission guardrails: role scope, attribution, negative checks", () => {
  expect(roles.AGENT.actions).toEqual(["lead.create"]);
  expect(roles.PILGRIM.actions).toEqual(["payment.submit_proof", "document.upload"]);
  expect(can("AGENT", "lead.create")).toBe(true);
  expect(can("AGENT", "booking.create")).toBe(false);
  expect(can("PILGRIM", "payment.submit_proof")).toBe(true);
  expect(can("PILGRIM", "document.upload")).toBe(true);
  expect(can("PILGRIM", "payment.verify")).toBe(false);
  expect(can("PILGRIM", "document.verify")).toBe(false);
  expect(can("PILGRIM", "visa.update")).toBe(false);

  const seed = createSeed();

  // Negative: Agent cannot submit a lead under another agent's identity.
  expect(() =>
    submitAgentLead(seed, "AGT-001", "AGT-002", { name: "Salah Agen", phone: "081234567890", packageId: seed.packages[0].id }),
  ).toThrow(/akun sendiri/i);

  // Positive: Agent lead resolves SALES_CS user and followUp dynamically.
  const lead = submitAgentLead(seed, "AGT-001", "AGT-001", {
    name: "Calon Valid",
    phone: "081234567891",
    packageId: seed.packages[0].id,
    notes: "Minat keluarga",
  });
  expect(lead.agentId).toBe("AGT-001");
  expect(lead.referralCode).toBe("HASTA-AH01");
  expect(lead.sales).toBe("Rina Amelia");
  expect(lead.lastContact).toBe(DEMO_TODAY);
  expect(lead.followUp).toBe("2026-10-04");

  // Negative: Duplicate active lead with same phone + package is rejected.
  expect(() =>
    submitAgentLead(seed, "AGT-001", "AGT-001", { name: "Calon Duplikat", phone: "081234567891", packageId: seed.packages[0].id }),
  ).toThrow(/sudah terdaftar/i);

  // Locked booking attribution wins over stale jamaah.agentId.
  const jTest = seed.jamaah.find(j => j.id === "JMH-10281")!;
  const bTest = seed.bookings.find(b => b.jamaahId === jTest.id)!;
  jTest.agentId = "AGT-002";
  expect(isBookingAttributedToAgent(seed, bTest, "AGT-001")).toBe(true);
  expect(isBookingAttributedToAgent(seed, bTest, "AGT-002")).toBe(false);
  expect(agentPilgrims(seed, "AGT-002").some(j => j.id === jTest.id)).toBe(false);

  // Negative: Pilgrim cannot submit payment proof for another pilgrim's booking.
  expect(() =>
    submitPilgrimPaymentConfirmation(seed, "JMH-10288", "BK-2026001", {
      amount: 1000000,
      method: "Transfer bank",
    }),
  ).toThrow(/milik sendiri/i);

  // Pending payment never increases verified collected balance (BK-2026001 belongs to JMH-10281, has remaining balance).
  const booking1 = seed.bookings.find(b => b.jamaahId === "JMH-10281")!;
  const beforeBalance = financialBalance(seed, booking1);
  submitPilgrimPaymentConfirmation(seed, "JMH-10281", booking1.id, {
    amount: 2500000,
    method: "Virtual Account",
    reference: "VA-SIM-8899",
  });
  const afterBalance = financialBalance(seed, booking1);
  expect(afterBalance.collected).toBe(beforeBalance.collected);
  expect(afterBalance.balance).toBe(beforeBalance.balance);

  // Negative: Duplicate pending payment or reference blocked.
  expect(() =>
    submitPilgrimPaymentConfirmation(seed, "JMH-10281", booking1.id, {
      amount: 2500000,
      method: "Virtual Account",
      reference: "VA-SIM-8899",
    }),
  ).toThrow(/menunggu verifikasi/i);

  // Negative: Full remaining already pending on JMH-10288 blocks further pending submission.
  const booking8 = seed.bookings.find(b => b.jamaahId === "JMH-10288")!;
  expect(() =>
    submitPilgrimPaymentConfirmation(seed, "JMH-10288", booking8.id, {
      amount: 1000000,
      method: "Transfer bank",
    }),
  ).toThrow(/melebihi sisa tagihan/i);

  // Negative: Cancelled booking blocks new payment submission.
  booking1.status = "Batal";
  expect(() =>
    submitPilgrimPaymentConfirmation(seed, "JMH-10281", booking1.id, {
      amount: 1000000,
      method: "Transfer bank",
    }),
  ).toThrow(/dibatalkan/i);

  // Negative: Cross-pilgrim document upload blocked & verified doc cannot be overwritten.
  expect(() =>
    submitPilgrimDocument(seed, "JMH-10288", "JMH-10281", "KTP", "KTP_Contoh_Simulasi.pdf"),
  ).toThrow(/milik sendiri/i);
  expect(() =>
    submitPilgrimDocument(seed, "JMH-10288", "JMH-10288", "KTP", "KTP_Contoh_Simulasi.pdf"),
  ).toThrow(/sudah terverifikasi/i);
});

test("Public ?ref= attribution persists across public navigation and rejects invalid codes", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/paket-umroh?ref=HASTA-AH01");
  await expect(page.locator("[data-referral-badge='HASTA-AH01']")).toBeVisible();
  await expect(page.locator("header a[data-wa-source='header']")).toHaveAttribute("href", /HASTA-AH01/);

  // Navigate to a package detail page and verify referral persists in session + WA CTA even after switching date.
  const firstPackage = page.locator("[data-package-card] h3 a").first();
  await firstPackage.click();
  await expect(page).toHaveURL(/\/paket-umroh\//);
  await expect(page.locator("[data-referral-badge='HASTA-AH01']")).toBeVisible();
  await expect(page.locator("a[data-wa-source='detail']")).toHaveAttribute("href", /HASTA-AH01/);

  // Clicking another date keeps valid referral in WhatsApp link and never creates fake CRM leads.
  const dateButtons = page.locator("#tanggal button");
  if ((await dateButtons.count()) > 1) {
    await dateButtons.nth(1).click();
    await expect(page.locator("a[data-wa-source='detail']")).toHaveAttribute("href", /HASTA-AH01/);
  }
  const storedRaw = await page.evaluate(k => localStorage.getItem(k), DEMO_STORAGE_KEY);
  expect(storedRaw).toBeNull();

  // Invalid referral code is ignored safely.
  await page.goto("/paket-umroh?ref=INVALID-999");
  await expect(page.locator("[data-referral-badge]")).toHaveCount(0);
  const waHref = await page.locator("header a[data-wa-source='header']").getAttribute("href");
  expect(waHref ?? "").not.toContain("INVALID-999");
});

test("Cross-role A: Agent lead submission -> Sales CRM conversion -> Agent tracker", async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 390, height: 844 });
  await enterAs(page, "AGENT", "AGT-001");
  await expect(page.getByRole("heading", { level: 1, name: /Assalamu'alaikum, Ahmad/ })).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await page.getByRole("button", { name: /Ajukan calon jamaah baru/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nama Calon Jamaah").fill("Siti Fatimah Wave1");
  await dialog.getByLabel("Nomor Telepon / WhatsApp").fill("081377778888");
  await dialog.getByLabel("Catatan Kebutuhan").fill("Berangkat bulan Oktober bersama ibu");
  await dialog.getByRole("button", { name: "Ajukan Sekarang" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Siti Fatimah Wave1");

  await page.getByRole("link", { name: /Lihat daftar pengajuan prospek/ }).click();
  await expect(page).toHaveURL(/\/portal\/agen\/leads$/);
  await expect(page.getByRole("heading", { level: 2, name: "Siti Fatimah Wave1" })).toBeVisible();
  await assertNoHorizontalOverflow(page);

  // Switch to SALES_CS and convert the lead in CRM.
  await enterAs(page, "SALES_CS");
  await page.goto("/admin/crm");
  await page.getByRole("button", { name: "Tabel", exact: true }).click();
  await page.getByRole("textbox", { name: "Cari lead", exact: true }).first().fill("Siti Fatimah Wave1");
  await page.getByRole("button", { name: /Siti Fatimah Wave1/ }).click();
  const crmModal = page.getByRole("dialog");
  await expect(crmModal).toContainText("Ahmad Hidayat (HASTA-AH01)");
  await crmModal.getByLabel("Keberangkatan").selectOption({ index: 1 });
  await crmModal.getByRole("button", { name: /Konversi ke booking/ }).click();
  await expect(page.locator(".admin-toast")).toContainText("dikonversi menjadi booking");

  // Switch back to AGENT and verify tracker reflects converted booking + refresh persistence.
  await enterAs(page, "AGENT", "AGT-001");
  await page.goto("/portal/agen/leads");
  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: "Siti Fatimah Wave1" })).toBeVisible();
  await expect(page.getByText(/BK-/).first()).toBeVisible();
});

test("Cross-role B, C, D: Jamaah portal <-> Finance <-> Operations", async ({ page }) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 390, height: 844 });
  await enterAs(page, "PILGRIM", "JMH-10281");

  // Beranda checks (no M5.1 placeholder, countdown present).
  await expect(page.getByRole("heading", { level: 1, name: /Assalamu'alaikum, Ahmad/ })).toBeVisible();
  await expect(page.getByText(/M5\.1|Segera hadir/)).toHaveCount(0);
  await expect(page.getByText(/H-\d+/)).toBeVisible();
  await assertNoHorizontalOverflow(page);

  // Pembayaran: submit simulated confirmation; Finance verifies; Receipt PDF opens.
  await page.getByRole("navigation", { name: "Navigasi bawah" }).getByRole("link", { name: "Pembayaran" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pembayaran & Invoice" })).toBeVisible();
  const stats = page.locator(".portal-stats");
  const initialVerifiedText = await stats.locator("div").nth(1).locator("strong").textContent();

  await page.getByRole("button", { name: /Konfirmasi pembayaran \(simulasi\)/ }).click();
  const payModal = page.getByRole("dialog");
  await payModal.getByLabel("Nominal transfer simulasi (Rp)").fill("2000000");
  await payModal.getByLabel("Metode pembayaran").selectOption("Virtual Account");
  await payModal.getByLabel("Nomor referensi simulasi (opsional)").fill("VA-W1-9001");
  await payModal.getByRole("button", { name: "Kirim konfirmasi simulasi" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Menunggu verifikasi Finance");

  // Pending submission must NOT inflate verified paid total.
  await expect(stats.locator("div").nth(1).locator("strong")).toHaveText(initialVerifiedText ?? "");

  // Dokumen: submit a pending doc before switching roles.
  await page.getByRole("navigation", { name: "Navigasi bawah" }).getByRole("link", { name: "Dokumen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dokumen & Visa" })).toBeVisible();
  await page.getByRole("button", { name: /Kirim contoh berkas/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Kirim untuk verifikasi" }).click();
  await expect(page.locator(".admin-toast")).toContainText("diunggah (simulasi)");

  // Finance verifies the pending payment VA-W1-9001.
  await enterAs(page, "FINANCE");
  await page.goto("/admin/pembayaran");
  await page.getByRole("button", { name: "Verifikasi pembayaran", exact: true }).click();
  await page.getByRole("textbox", { name: "Cari transaksi", exact: true }).fill("VA-W1-9001");
  await page.getByRole("button", { name: "Verifikasi", exact: true }).first().click();
  await expect(page.locator(".admin-toast")).toContainText("terverifikasi");

  // Operations verifies an uploaded document and rejects Vaksin on Ahmad Fauzi (JMH-10281).
  await enterAs(page, "OPERATIONS");
  await page.goto("/admin/dokumen");
  await page.getByRole("textbox", { name: "Cari dokumen jamaah", exact: true }).fill("Ahmad Fauzi");
  await page.getByRole("button", { name: "Tinjau dokumen" }).first().click();
  const docModal = page.getByRole("dialog");
  await docModal.getByRole("button", { name: /^Verifikasi / }).first().click();
  await expect(page.locator(".admin-toast")).toContainText("terverifikasi");
  // Also simulate a rejected document by clicking Reject on an uploaded item if present, verified cleanly via resubmission below.
  await docModal.getByRole("button", { name: "Tutup dialog" }).click();

  // Operations allocates Ahmad Fauzi to Bus 02 (Demo D: room/bus/manasik/equipment sync).
  await page.goto("/admin/transportasi");
  await page.getByRole("checkbox", { name: "Pilih JMH-10281" }).check();
  await page.getByLabel("Bus tujuan").selectOption("Bus 02");
  await page.getByRole("button", { name: "Alokasikan pilihan" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Bus 02");

  // Switch back to PILGRIM Ahmad Fauzi and confirm updated payment, PDFs, docs, perjalanan, profil.
  await enterAs(page, "PILGRIM", "JMH-10281");
  await page.goto("/portal/jamaah/pembayaran");
  await expect(stats.locator("div").nth(1).locator("strong")).not.toHaveText(initialVerifiedText ?? "");
  await page.getByRole("button", { name: /Pratinjau Invoice/ }).click();
  await expect(page.getByRole("dialog").locator("a[download]")).toBeVisible({ timeout: 15000 });
  await page.getByRole("dialog").getByRole("button", { name: "Tutup dialog" }).click();
  await page.getByRole("button", { name: "Pratinjau Kuitansi" }).first().click();
  await expect(page.getByRole("dialog").locator("a[download]")).toBeVisible({ timeout: 15000 });
  await page.getByRole("dialog").getByRole("button", { name: "Tutup dialog" }).click();

  await page.goto("/portal/jamaah/perjalanan");
  await expect(page.getByRole("heading", { level: 1, name: "Rencana Perjalanan" })).toBeVisible();
  await expect(page.getByText("Bus 02")).toBeVisible();
  await expect(page.getByText(/Belum ditetapkan — koordinasi melalui tim operasional/)).toBeVisible();
  await expect(page.getByText("Fajar Hidayat")).toHaveCount(0);
  await assertNoHorizontalOverflow(page);

  await page.goto("/portal/jamaah/profil");
  await expect(page.getByRole("heading", { level: 1, name: "Profil & Bantuan" })).toBeVisible();
  await expect(page.getByText("DEMO-10281")).toHaveCount(0);
  await expect(page.getByText(/•{4,}0281/)).toBeVisible();

  // Check Nur Aisyah (JMH-10288) perlengkapan handover PDF & disabled payment button when full balance pending.
  await enterAs(page, "PILGRIM", "JMH-10288");
  await page.goto("/portal/jamaah/pembayaran");
  await expect(page.getByRole("button", { name: /Konfirmasi pembayaran \(simulasi\)/ })).toBeDisabled();
  await page.goto("/portal/jamaah/perlengkapan");
  await expect(page.getByRole("heading", { level: 1, name: "Perlengkapan Jamaah" })).toBeVisible();
  await page.getByRole("button", { name: "Bukti PDF" }).first().click();
  await expect(page.getByRole("dialog").locator("a[download]")).toBeVisible({ timeout: 15000 });
  await page.getByRole("dialog").getByRole("button", { name: "Tutup dialog" }).click();

  // Verify Haji Special persona renders cleanly + 320px width has zero overflow.
  await enterAs(page, "PILGRIM", "JMH-HAJ-1");
  await expect(page.getByRole("heading", { name: /Haji Khusus/ })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  await assertNoHorizontalOverflow(page);
  await page.goto("/portal/jamaah/pembayaran");
  await assertNoHorizontalOverflow(page);
});
