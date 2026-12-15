import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { enterAs } from "./helpers/session";
import { can } from "../lib/admin/access";
import { createSeed, DEMO_TODAY } from "../content/admin/seed";
import { CURRENT_DEMO_VERSION } from "../lib/admin/migrations";
import { decodeDemo, DEMO_STORAGE_KEY, encodeDemo } from "../lib/admin/persistence";
import { lockCareerPeriod, moveAgent } from "../content/admin/career";
import { addBooking, recordPayment, verifyPayment } from "../lib/admin/model";
import {
  addManualAdjustment,
  agentCommissionSummary,
  approvePayout,
  approveRewardAchievement,
  cancelBooking,
  derivedCommissionStatus,
  evaluateRewardPrograms,
  markPayoutPaid,
  preparePayout,
  reconcileCommissions,
  saveCommissionPolicy,
  summarizeLedgerEntries,
  voidPayout,
} from "../lib/admin/commissions";
import {
  commissionStatementDocument,
  packageBrochureDocument,
  payoutSlipDocument,
  renderFinancialPDF,
} from "../lib/admin/financial-documents";

async function assertNoHorizontalOverflow(page: Page) {
  const ok = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(ok).toBe(true);
}

test("Wave 3 domain engine: policies, direct/network commissions, historical snapshot, reversals, payouts, rewards, PDF & v5->v6 migration", async () => {
  expect(CURRENT_DEMO_VERSION).toBe(6);

  // Permission & separation-of-duties alignment (§17 & §8)
  expect(can("OWNER", "agent.hierarchy")).toBe(true);
  expect(can("OWNER", "agent.period_lock")).toBe(true);
  expect(can("OWNER", "agen:write")).toBe(false);
  expect(can("OWNER", "commission.policy")).toBe(true);
  expect(can("OWNER", "commission.approve")).toBe(true);
  expect(can("OWNER", "commission.pay")).toBe(false);
  expect(can("OWNER", "payout.prepare")).toBe(false);
  expect(can("FINANCE", "payout.prepare")).toBe(true);
  expect(can("FINANCE", "commission.pay")).toBe(true);
  expect(can("FINANCE", "commission.approve")).toBe(false);
  expect(can("FINANCE", "commission.policy")).toBe(false);
  expect(can("AGENT", "commission.approve")).toBe(false);

  const seed = createSeed();

  // Seed coherence check: direct, network, pending-hold, paid, draft, approved, reversal all present
  const agt1Summary = agentCommissionSummary(seed, "AGT-001", DEMO_TODAY);
  expect(agt1Summary.personalGross).toBeGreaterThan(0);
  expect(agt1Summary.overrideGross).toBeGreaterThan(0);
  expect(agt1Summary.pendingHold).toBeGreaterThan(0);
  expect(agt1Summary.payable).toBeGreaterThan(0);
  expect(agt1Summary.paid).toBeGreaterThan(0);
  expect(seed.payouts.some(p => p.status === "PAID")).toBe(true);
  expect(seed.payouts.some(p => p.status === "APPROVED")).toBe(true);
  expect(seed.payouts.some(p => p.status === "DRAFT")).toBe(true);
  expect(seed.commissionLedger.some(e => e.type === "REVERSAL")).toBe(true);

  // Idempotency: re-reconciling generates 0 duplicate entries
  const countBefore = seed.commissionLedger.length;
  expect(reconcileCommissions(seed, "USR-1")).toHaveLength(0);
  expect(seed.commissionLedger).toHaveLength(countBefore);

  // Create booking for downline AGT-004 (hierarchy: AGT-004 -> AGT-002 -> AGT-001), test pending exclusion + lock + upline move immutability
  const depOpen = seed.departures.find(d => d.status === "Persiapan")!;
  const newJ = { ...seed.jamaah[0], id: "JMH-W3-1", name: "Jamaah W3 Uji", agentId: "AGT-004" };
  seed.jamaah.push(newJ);
  const bk = addBooking(seed, newJ.id, depOpen.id, "Quad", {
    agentId: "AGT-004",
    source: "LEAD",
    code: "HASTA-NH04",
  });
  // Pending payment MUST NOT earn commission
  recordPayment(seed, bk.id, 10000000, "Transfer bank", DEMO_TODAY, "DP-SIM");
  expect(reconcileCommissions(seed, "USR-1")).toHaveLength(0);

  // Verify DP only -> locks attribution snapshot & uplineSnapshot [AGT-002, AGT-001]; still not FULLY_PAID
  const dpPay = seed.payments[0];
  verifyPayment(seed, dpPay.id);
  expect(bk.attribution?.lockedAt).toBe(DEMO_TODAY);
  expect(bk.attribution?.uplineSnapshot).toEqual(["AGT-002", "AGT-001"]);
  expect(seed.commissionLedger.some(e => e.bookingId === bk.id)).toBe(false);

  // Move AGT-004 under AGT-003 AFTER attribution lock -> old locked booking keeps AGT-002 & AGT-001!
  moveAgent(seed, "AGT-004", "AGT-003", "Uji snapshot historis", "USR-4");

  // Full remaining payment + Finance verification -> earns PERSONAL (AGT-004) + OVERRIDE T1 (AGT-002) + OVERRIDE T2 (AGT-001)
  recordPayment(seed, bk.id, bk.total - 10000000, "Transfer bank", DEMO_TODAY, "LUNAS-SIM");
  verifyPayment(seed, seed.payments[0].id);
  const bkEntries = seed.commissionLedger.filter(e => e.bookingId === bk.id);
  expect(bkEntries.find(e => e.type === "PERSONAL")?.agentId).toBe("AGT-004");
  expect(bkEntries.find(e => e.type === "OVERRIDE" && e.tierDepth === 1)?.agentId).toBe("AGT-002");
  expect(bkEntries.find(e => e.type === "OVERRIDE" && e.tierDepth === 2)?.agentId).toBe("AGT-001");

  // Policy versioning preserves historical ledger policyVersion = 1
  const activeUmrahPol = seed.commissionPolicies.find(p => p.id === "POL-UMRAH-2026")!;
  expect(() =>
    saveCommissionPolicy(seed, { ...activeUmrahPol, id: "POL-CONFLICT", name: "Konflik Aktif", version: 1 }),
  ).toThrow(/bentrok/i);
  const updatedPol = saveCommissionPolicy(seed, {
    ...activeUmrahPol,
    personal: { ...activeUmrahPol.personal, amount: 1500000 },
  });
  expect(updatedPol.version).toBe(2);
  expect(bkEntries.every(e => e.policyVersion === 1)).toBe(true);

  // Payout lifecycle & negative checks (hold window blocked, duplicate blocked, negative net blocked, void on PAID blocked)
  const holdEntry = bkEntries.find(e => e.agentId === "AGT-004")!;
  expect(derivedCommissionStatus(holdEntry, seed, DEMO_TODAY)).toBe("PENDING_HOLD");
  expect(() => preparePayout(seed, "AGT-004", [holdEntry.id], "Oktober 2026", "USR-3", DEMO_TODAY)).toThrow(/masa tunggu/i);

  const agt1Payables = seed.commissionLedger.filter(
    e => e.agentId === "AGT-001" && !e.payoutId && derivedCommissionStatus(e, seed, DEMO_TODAY) === "PAYABLE",
  );
  const payout = preparePayout(seed, "AGT-001", [agt1Payables[0].id], "Oktober 2026 Batch 2", "USR-3", DEMO_TODAY);
  expect(() => preparePayout(seed, "AGT-001", [agt1Payables[0].id], "Duplikat", "USR-3", DEMO_TODAY)).toThrow(/sudah terhubung/i);
  approvePayout(seed, payout.id, "USR-4", DEMO_TODAY);
  markPayoutPaid(seed, payout.id, "TRF-W3-OK", "USR-3", DEMO_TODAY);
  expect(derivedCommissionStatus(agt1Payables[0], seed, DEMO_TODAY)).toBe("PAID");
  expect(() => voidPayout(seed, payout.id, "Coba batal")).toThrow(/tidak dapat dibatalkan/i);

  // Manual negative adjustment > payable blocks negative-net payout
  const adjNeg = addManualAdjustment(seed, "AGT-004", -500000, "Koreksi demo", "USR-4");
  expect(() => preparePayout(seed, "AGT-004", [adjNeg.id], "Negatif", "USR-3", DEMO_TODAY)).toThrow(/lebih dari Rp 0/i);

  // Cancellation appends immutable reversal while preserving original earned records
  const revs = cancelBooking(seed, bk.id, "USR-3");
  expect(revs.length).toBe(bkEntries.length);
  expect(seed.commissionLedger.some(e => e.bookingId === bk.id && e.type === "PERSONAL" && e.amount > 0)).toBe(true);
  expect(seed.commissionLedger.some(e => e.bookingId === bk.id && e.type === "REVERSAL" && e.amount < 0)).toBe(true);

  // Period lock + reward evaluation -> CASH BONUS & NON_CASH reward on fresh seed
  const rewardSeed = createSeed();
  lockCareerPeriod(rewardSeed, "2026-Q4", "USR-4");
  const newAch = evaluateRewardPrograms(rewardSeed);
  expect(newAch.some(a => a.agentId === "AGT-001" && a.programId === "RWD-YEAR-TEAM")).toBe(true);
  const cashAch = newAch.find(a => a.programId === "RWD-Q4-PERSONAL")!;
  expect(cashAch).toBeDefined();
  approveRewardAchievement(rewardSeed, cashAch.id, "USR-4");
  expect(rewardSeed.commissionLedger.some(e => e.type === "BONUS" && e.rewardAchievementId === cashAch.id && e.amount === 2500000)).toBe(true);

  // PDF generation & exact amount reconciliation with real font/logo assets
  const assets = {
    logo: new Uint8Array(readFileSync("public/logo-mark.png")),
    regular: new Uint8Array(readFileSync("public/fonts/Lato-Regular.ttf")),
    bold: new Uint8Array(readFileSync("public/fonts/Lato-Bold.ttf")),
  };
  const slipModel = payoutSlipDocument(seed, payout.id);
  expect(slipModel.presentation.net).toBe(BigInt(payout.net));
  const slipBytes = await renderFinancialPDF(slipModel, assets);
  expect(slipBytes.byteLength).toBeGreaterThan(2000);

  const stmtModel = commissionStatementDocument(seed, "AGT-001");
  expect(stmtModel.presentation.netTotal).toBe(BigInt(agentCommissionSummary(seed, "AGT-001", DEMO_TODAY).netEarned));
  const stmtBytes = await renderFinancialPDF(stmtModel, assets);
  expect(stmtBytes.byteLength).toBeGreaterThan(2000);

  const brochureModel = packageBrochureDocument(seed, "UMRAH", seed.packages[0].id, "HASTA-AH01");
  const brochureBytes = await renderFinancialPDF(brochureModel, assets);
  expect(brochureBytes.byteLength).toBeGreaterThan(2000);

  // v5 -> v6 migration is deterministic, idempotent, preserves Wave 2 & balances
  const v5Mock = {
    version: 5,
    state: (() => {
      const clone = structuredClone(seed) as Record<string, unknown>;
      delete clone.commissionPolicies;
      delete clone.commissionLedger;
      delete clone.rewardPrograms;
      delete clone.rewardAchievements;
      delete clone.payouts;
      return clone;
    })(),
  };
  const migrated1 = decodeDemo(JSON.stringify(v5Mock));
  expect(migrated1.commissionPolicies.length).toBeGreaterThanOrEqual(2);
  expect(migrated1.commissionLedger.length).toBeGreaterThan(0);
  expect(migrated1.tourLeaderAssignments).toHaveLength(seed.tourLeaderAssignments.length);
  const countAfterMig = migrated1.commissionLedger.length;
  const migrated2 = decodeDemo(encodeDemo(migrated1));
  expect(migrated2.commissionLedger).toHaveLength(countAfterMig);
});

test("Cross-role Wave 3 A-E: Direct & network commission, Owner approval, Finance payout + slip PDF, Cancellation reversal, Package promo referral", async ({ page }) => {
  test.setTimeout(360000);
  await page.setViewportSize({ width: 1280, height: 900 });

  // A & B: Downline AGT-002 (Fitria) submits prospect -> Sales converts -> Finance verifies full payment
  await enterAs(page, "AGENT", "AGT-002");
  await page.getByRole("button", { name: /Ajukan calon jamaah baru/ }).click();
  const leadDialog = page.getByRole("dialog");
  await leadDialog.getByLabel("Nama Calon Jamaah").fill("Kandidat Komisi Wave 3");
  await leadDialog.getByLabel("Nomor Telepon / WhatsApp").fill("081299887766");
  await leadDialog.getByRole("button", { name: "Ajukan Sekarang" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Kandidat Komisi Wave 3");

  // Sales converts lead -> booking
  await enterAs(page, "SALES_CS");
  await page.goto("/admin/crm");
  await page.getByRole("button", { name: "Tabel", exact: true }).click();
  await page.getByRole("button", { name: /Kandidat Komisi Wave 3/ }).click();
  const convDialog = page.getByRole("dialog");
  await convDialog.locator("select[name=departure]").selectOption({ index: 1 });
  await convDialog.getByRole("button", { name: /Konversi ke booking/ }).click();
  await expect(page.locator(".admin-toast")).toContainText(/dikonversi menjadi booking/i);

  // Find created booking ID on booking table & verify full payment as Finance
  await page.goto("/admin/booking");
  const bkLink = page.getByRole("row", { name: /Kandidat Komisi Wave 3/ }).locator("a").first();
  const bookingId = (await bkLink.textContent())!.trim();

  await enterAs(page, "FINANCE");
  await page.goto(`/admin/booking/${bookingId}`);
  const contractText = await page.locator(".invoice-total strong").textContent();
  const contractDigits = contractText!.replace(/\D/g, "");
  await page.getByRole("button", { name: /Catat pembayaran/ }).click();
  const payDialog = page.getByRole("dialog");
  await payDialog.locator("input[name=amount]").fill(contractDigits);
  await payDialog.getByRole("button", { name: /Simpan pembayaran/ }).click();
  await expect(page.locator(".admin-toast")).toContainText(/pembayaran/i);

  await page.goto("/admin/pembayaran");
  await page.getByRole("button", { name: "Verifikasi pembayaran", exact: true }).click();
  await page.getByRole("row", { name: new RegExp(bookingId) }).getByRole("button", { name: "Verifikasi" }).first().click();
  await expect(page.locator(".admin-toast")).toContainText("terverifikasi");

  // Check backoffice /admin/komisi shows both AGT-002 direct & AGT-001 network override for bookingId
  await page.goto("/admin/komisi");
  await page.getByPlaceholder(/Cari/).fill(bookingId);
  await expect(page.locator("tbody")).toContainText("Fitria Ramadhani");
  await expect(page.locator("tbody")).toContainText("Ahmad Hidayat");

  // Agent AGT-002 sees own commission & does NOT see AGT-001's override row
  await enterAs(page, "AGENT", "AGT-002");
  await page.goto("/portal/agen/komisi");
  await expect(page.getByText(bookingId).first()).toBeVisible();
  await expect(page.getByText("Komisi jaringan tingkat 1 dari Fitria Ramadhani")).toHaveCount(0);

  // Agent AGT-001 sees override commission
  await enterAs(page, "AGENT", "AGT-001");
  await page.goto("/portal/agen/komisi");
  await expect(page.getByText(bookingId).first()).toBeVisible();

  // C: Payout lifecycle -> Finance prepares DRAFT (and cannot Approve), Owner approves (and cannot Pay), Finance marks PAID -> Agent sees Slip PDF
  await enterAs(page, "FINANCE");
  await page.goto("/admin/komisi");
  await page.getByRole("button", { name: /Siapkan pencairan/ }).click();
  const poDialog = page.getByRole("dialog");
  await poDialog.getByLabel("Label Periode Pencairan").fill("Oktober 2026 Wave 3");
  await poDialog.getByRole("button", { name: "Simpan Draf Pencairan" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Draf pencairan komisi");
  await page.getByRole("button", { name: "Pencairan", exact: true }).click();
  const w3PayoutRow = page.getByRole("row", { name: /Oktober 2026 Wave 3/ });
  await expect(w3PayoutRow).toBeVisible();
  await expect(w3PayoutRow.getByRole("button", { name: "Setujui" })).toHaveCount(0);

  // Owner approves DRAFT payout & verifies Owner permission on /admin/agen hierarchy without full agen:write
  await enterAs(page, "OWNER");
  await page.goto("/admin/agen");
  await expect(page.getByRole("button", { name: "Tambah mitra" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pindah" }).first()).toBeVisible();
  await page.goto("/admin/komisi");
  await page.getByRole("button", { name: "Pencairan", exact: true }).click();
  const ownerRow = page.getByRole("row", { name: /Oktober 2026 Wave 3/ });
  await ownerRow.getByRole("button", { name: "Setujui" }).click();
  await expect(page.locator(".admin-toast")).toContainText("disetujui Owner");
  await expect(page.getByRole("row", { name: /Oktober 2026 Wave 3/ }).getByRole("button", { name: "Tandai dibayar" })).toHaveCount(0);

  // Finance marks APPROVED payout PAID (simulated)
  await enterAs(page, "FINANCE");
  await page.goto("/admin/komisi");
  await page.getByRole("button", { name: "Pencairan", exact: true }).click();
  await page.getByRole("row", { name: /Oktober 2026 Wave 3/ }).getByRole("button", { name: "Tandai dibayar" }).click();
  const paidDialog = page.getByRole("dialog");
  await paidDialog.getByLabel("Referensi Transfer Simulasi").fill("TRF-SIM-W3-999");
  await paidDialog.getByRole("button", { name: "Konfirmasi Dibayar" }).click();
  await expect(page.locator(".admin-toast")).toContainText("dibayar");

  // Agent AGT-001 sees Paid payout and opens Slip Pencairan PDF
  await page.setViewportSize({ width: 390, height: 844 });
  await enterAs(page, "AGENT", "AGT-001");
  await page.goto("/portal/agen/komisi");
  await page.getByRole("button", { name: /^Pencairan/ }).click();
  const poCard = page.locator("[data-payout-card]").filter({ hasText: "Oktober 2026 Wave 3" });
  await expect(poCard).toContainText("TRF-SIM-W3-999");
  await poCard.getByRole("button", { name: /Pratinjau Slip Pencairan/ }).click();
  await expect(page.getByRole("dialog").locator("a[download]")).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("dialog").getByRole("link", { name: "Buka di tab baru" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Tutup dialog" }).click();

  // D: Finance cancels newly created booking -> reversal entry created in ledger
  await page.setViewportSize({ width: 1280, height: 900 });
  await enterAs(page, "FINANCE");
  await page.goto(`/admin/booking/${bookingId}`);
  await page.getByRole("button", { name: "Batalkan booking" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ya, lanjutkan" }).click();
  await expect(page.locator(".admin-toast")).toContainText("dibatalkan");
  await page.goto("/admin/komisi");
  await page.getByRole("combobox", { name: "Semua jenis" }).selectOption("REVERSAL");
  await expect(page.locator("tbody")).toContainText(bookingId);

  // E: Agent Catalog & Promotional Toolkit + public ?ref= preservation + 320px/390px responsive check
  await enterAs(page, "AGENT", "AGT-001");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/portal/agen", "/portal/agen/komisi", "/portal/agen/paket", "/portal/agen/promosi"]) {
      await page.goto(path);
      await assertNoHorizontalOverflow(page);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/portal/agen/promosi");
  await expect(page.locator("[data-promo-message]")).toContainText("HASTA-AH01");
  await page.getByRole("button", { name: /Unduh Brosur PDF/ }).click();
  await expect(page.getByRole("dialog").locator("a[download]")).toBeVisible({ timeout: 15000 });
  await page.getByRole("dialog").getByRole("button", { name: "Tutup dialog" }).click();

  await page.goto("/portal/agen/paket");
  const pkgPreviewHref = await page.locator("[data-agent-package] a", { hasText: /Pratinjau publik/ }).first().getAttribute("href");
  expect(pkgPreviewHref).toContain("ref=HASTA-AH01");
  await page.goto(pkgPreviewHref!);
  await expect(page.locator("[data-referral-badge]")).toContainText("HASTA-AH01");

  // Reload keeps storage v6 state
  await page.goto("/portal/agen/komisi");
  const storedRaw = await page.evaluate(key => window.localStorage.getItem(key), DEMO_STORAGE_KEY);
  expect(JSON.parse(storedRaw!).version).toBe(6);
});

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: new Uint8Array(bytes) }).promise;
  let full = "";
  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    full += " " + content.items.map(it => ("str" in it ? it.str : "")).join(" ");
  }
  return full.replace(/\s+/g, " ").trim();
}

test("V01-V06 financial integrity, PDF content, Hajj promotion, Owner capability banner & mobile Rincian Komisi modal", async ({ page }) => {
  test.setTimeout(240000);
  const seed = createSeed();

  // V06: Exact unrounded ledger reconciliation for ALL agents & backoffice global ledger
  const globalTotals = summarizeLedgerEntries(seed.commissionLedger, seed, DEMO_TODAY);
  expect(globalTotals.reconciled).toBe(true);
  expect(globalTotals.reversedNet).toBe(0);
  expect(globalTotals.paid + globalTotals.inPayout + globalTotals.payable + globalTotals.pendingHold).toBe(globalTotals.netEarned);
  for (const agent of seed.agents) {
    const s = agentCommissionSummary(seed, agent.id, DEMO_TODAY);
    expect(s.reconciled).toBe(true);
    expect(s.reversedNet).toBe(0);
    expect(s.paid + s.inPayout + s.payable + s.pendingHold).toBe(s.netEarned);
  }
  // Explicitly verify BK-2026049 (cancelled before payout): positive + REVERSAL entries are all REVERSED (0 net payable distortion)
  const bk49Entries = seed.commissionLedger.filter(e => e.bookingId === "BK-2026049");
  expect(bk49Entries.length).toBe(4);
  expect(bk49Entries.every(e => derivedCommissionStatus(e, seed, DEMO_TODAY) === "REVERSED")).toBe(true);

  // V01: Policy version idempotency -> existing booking stays v1 with 0 duplicates, subsequent booking earns v2
  const v1State = createSeed();
  const polV1 = v1State.commissionPolicies.find(p => p.id === "POL-UMRAH-2026")!;
  const bkA = v1State.bookings.find(b => b.id === "BK-2026041")!;
  const beforeA = v1State.commissionLedger.filter(e => e.bookingId === bkA.id);
  expect(beforeA.every(e => e.policyVersion === 1)).toBe(true);
  const savedV2 = saveCommissionPolicy(v1State, { ...polV1, useAgentFlatOverride: false, personal: { ...polV1.personal, amount: 1750000 } });
  expect(savedV2.version).toBe(2);
  const countPreReconcile = v1State.commissionLedger.length;
  expect(reconcileCommissions(v1State, "USR-1")).toHaveLength(0);
  expect(v1State.commissionLedger).toHaveLength(countPreReconcile);
  expect(v1State.commissionLedger.filter(e => e.bookingId === bkA.id).every(e => e.policyVersion === 1)).toBe(true);
  // New booking B qualifies after v2
  const openDep = v1State.departures.find(d => d.status === "Persiapan")!;
  const jB = { ...v1State.jamaah[0], id: "JMH-V01-B", name: "Jamaah V01 B", agentId: "AGT-005" };
  v1State.jamaah.push(jB);
  const bkB = addBooking(v1State, jB.id, openDep.id, "Quad", { agentId: "AGT-005", source: "REFERRAL_CODE", code: "HASTA-RF05" });
  recordPayment(v1State, bkB.id, bkB.total, "Transfer bank", DEMO_TODAY, "V01-LUNAS");
  verifyPayment(v1State, v1State.payments[0].id);
  const v2Entries = v1State.commissionLedger.filter(e => e.bookingId === bkB.id);
  expect(v2Entries.find(e => e.type === "PERSONAL")?.policyVersion).toBe(2);
  expect(v2Entries.find(e => e.type === "PERSONAL")?.amount).toBe(1750000);

  // V02: Cancelling booking inside an APPROVED-but-unpaid payout voids the payout so it cannot be paid out silently
  const v2State = createSeed();
  const approvedPo = v2State.payouts.find(p => p.status === "APPROVED")!;
  const targetEntry = v2State.commissionLedger.find(e => e.id === approvedPo.entryIds[0])!;
  cancelBooking(v2State, targetEntry.bookingId, "USR-3");
  expect(approvedPo.status).toBe("VOID");
  expect(approvedPo.voidReason).toContain(targetEntry.bookingId);
  expect(targetEntry.payoutId).toBe("");
  expect(() => markPayoutPaid(v2State, approvedPo.id, "TRF-SHOULD-FAIL", "USR-3", DEMO_TODAY)).toThrow(/disetujui Owner/i);
  const v2AgentSummary = agentCommissionSummary(v2State, approvedPo.agentId, DEMO_TODAY);
  expect(v2AgentSummary.reconciled).toBe(true);
  expect(v2AgentSummary.reversedNet).toBe(0);

  // V03: Legacy v5 -> v6 migration preserves Wave 2/3 records & agent count without fabricating fake payouts
  const v5Clone = structuredClone(seed) as Record<string, unknown>;
  delete v5Clone.commissionPolicies;
  delete v5Clone.commissionLedger;
  delete v5Clone.rewardPrograms;
  delete v5Clone.rewardAchievements;
  delete v5Clone.payouts;
  const legacyMig1 = decodeDemo(JSON.stringify({ version: 5, state: v5Clone }));
  expect(legacyMig1.payouts).toHaveLength(0);
  expect(legacyMig1.agents).toHaveLength(seed.agents.length);
  expect(legacyMig1.commissionLedger.length).toBeGreaterThan(0);
  const legacyMig2 = decodeDemo(encodeDemo(legacyMig1));
  expect(legacyMig2.commissionLedger).toHaveLength(legacyMig1.commissionLedger.length);

  // V05: Real PDF text extraction across Draft, Approved, Paid payout slips, Commission Statement & Umrah/Hajj Brochures
  const assets = {
    logo: new Uint8Array(readFileSync("public/logo-mark.png")),
    regular: new Uint8Array(readFileSync("public/fonts/Lato-Regular.ttf")),
    bold: new Uint8Array(readFileSync("public/fonts/Lato-Bold.ttf")),
  };
  const fmtIdr = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;
  const draftPo = seed.payouts.find(p => p.id === "PO-SEED-3")!;
  const draftText = await extractPdfText(await renderFinancialPDF(payoutSlipDocument(seed, draftPo.id), assets));
  expect(draftText).toContain("Draf (Menunggu Owner)");
  expect(draftText).toContain(fmtIdr(draftPo.net));
  expect(draftText).toContain("DEMO");
  expect(draftText).toContain("Tidak ada transfer dana riil");
  expect(draftText).not.toContain("Dibayar (Simulasi)");

  const approvedPoV5 = seed.payouts.find(p => p.id === "PO-SEED-2")!;
  const approvedText = await extractPdfText(await renderFinancialPDF(payoutSlipDocument(seed, approvedPoV5.id), assets));
  expect(approvedText).toContain("Disetujui (Siap Dibayar)");
  expect(approvedText).toContain(fmtIdr(approvedPoV5.net));
  expect(approvedText).toContain("DEMO");

  const paidPo = seed.payouts.find(p => p.id === "PO-SEED-1")!;
  const paidText = await extractPdfText(await renderFinancialPDF(payoutSlipDocument(seed, paidPo.id), assets));
  expect(paidText).toContain("Dibayar (Simulasi)");
  expect(paidText).toContain("TRF-SIM-20260930-01");
  expect(paidText).toContain(fmtIdr(paidPo.net));
  expect(paidText).toContain("DEMO");

  const stmtText = await extractPdfText(await renderFinancialPDF(commissionStatementDocument(seed, "AGT-001"), assets));
  expect(stmtText).toContain("Laporan Komisi Mitra");
  expect(stmtText).toContain("HASTA-AH01");
  expect(stmtText).toContain("Dibayar");
  expect(stmtText).not.toMatch(/\b(PENDING_HOLD|PAYABLE|IN_PAYOUT)\b/);

  const hajjBrochureText = await extractPdfText(await renderFinancialPDF(packageBrochureDocument(seed, "HAJJ_SPECIAL", "HAJ-2028-A", "HASTA-AH01"), assets));
  expect(hajjBrochureText).toContain("Haji Khusus Amanah 2028");
  expect(hajjBrochureText).toContain("HASTA-AH01");
  expect(hajjBrochureText).toContain("USD 12.500");

  // Browser checks: Owner contextual notice (§1), V04 Hajj referral/promo/prospect, and mobile Rincian Komisi modal (§3)
  await page.setViewportSize({ width: 1280, height: 900 });
  await enterAs(page, "OWNER");
  await page.goto("/admin/komisi");
  await expect(page.locator(".readonly-notice")).not.toContainText("Mode lihat saja");
  await expect(page.locator(".readonly-notice")).toContainText("Kewenangan Owner / Direktur");
  // Verify NO raw enum keys remain exposed on Kebijakan cards
  await page.getByLabel("Pilihan tampilan").getByRole("button", { name: "Kebijakan", exact: true }).click();
  const mainText = await page.locator(".admin-content").textContent();
  expect(mainText).not.toMatch(/\b(FULLY_PAID|FIRST_PAYMENT_VERIFIED|NET_AGAINST_FUTURE|HAJJ_SPECIAL)\b/);
  await expect(page.getByText("Override jaringan").first()).toBeVisible();

  // V04: Agent Hajj catalog, promotion selector, Hajj brochure, Hajj lead submission, & /haji-khusus?ref=
  await enterAs(page, "AGENT", "AGT-001");
  await page.goto("/portal/agen/paket");
  const hajjCard = page.locator("[data-agent-package='HAJ-2028-A']");
  await expect(hajjCard).toBeVisible();
  const hajjHref = await hajjCard.getByRole("link", { name: /Pratinjau publik/ }).getAttribute("href");
  expect(hajjHref).toBe("/haji-khusus?ref=HASTA-AH01");
  await hajjCard.getByRole("button", { name: /Ajukan prospek/ }).click();
  const hajjLeadDialog = page.getByRole("dialog");
  await hajjLeadDialog.getByLabel("Nama Calon Jamaah").fill("Prospek Haji Demo");
  await hajjLeadDialog.getByLabel("Nomor Telepon / WhatsApp").fill("081355667788");
  await hajjLeadDialog.getByRole("button", { name: "Ajukan Sekarang" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Prospek Haji Demo");

  await page.goto("/portal/agen/promosi");
  await page.getByLabel("Pilih Paket Umrah atau Haji Khusus Aktif").selectOption("HAJ-2028-A");
  await expect(page.locator("[data-promo-message]")).toContainText("/haji-khusus?ref=HASTA-AH01");
  await page.getByRole("button", { name: /Unduh Brosur PDF/ }).click();
  await expect(page.getByRole("dialog").locator("a[download]")).toBeVisible({ timeout: 15000 });
  await page.getByRole("dialog").getByRole("button", { name: "Tutup dialog" }).click();

  await page.goto("/haji-khusus?ref=HASTA-AH01");
  await expect(page.locator("[data-referral-badge]")).toContainText("HASTA-AH01");

  // §3 Mobile Rincian Komisi modal hierarchy & scrollability at 320px and 390px
  await enterAs(page, "AGENT", "AGT-001");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 680 });
    await page.goto("/portal/agen/komisi");
    await page.getByRole("button", { name: "Rincian perhitungan" }).first().click();
    const modal = page.getByRole("dialog");
    await expect(modal.getByRole("heading", { name: "Rincian Komisi", exact: true })).toBeVisible();
    await expect(modal).toContainText("Nominal Komisi");
    await expect(modal).toContainText("Referensi entri:");
    const modalFooter = modal.getByText(/Referensi entri:/);
    await modalFooter.scrollIntoViewIfNeeded();
    await expect(modalFooter).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await modal.getByRole("button", { name: "Tutup dialog" }).click();
  }
});
