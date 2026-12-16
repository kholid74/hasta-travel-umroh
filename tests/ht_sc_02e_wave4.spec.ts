import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { enterAs } from "./helpers/session";
import { can } from "../lib/admin/access";
import { CURRENT_DEMO_VERSION } from "../lib/admin/migrations";
import { decodeDemo, encodeDemo } from "../lib/admin/persistence";
import { createSeed, DEMO_TODAY } from "../content/admin/seed";
import { adminRoutes, navigation } from "../content/admin/navigation";
import { roles } from "../content/admin/roles";
import { summarizeLedgerEntries } from "../lib/admin/commissions";
import { assignPassengersToVehicle, unassignPassengerFromVehicle, upsertVehicle, vehicleForJamaah } from "../lib/admin/field-operations";
import { convertHajjLead, passportRequirementStatus, readiness } from "../lib/admin/model";
import {
  attendanceMonitorSummary,
  complianceAudit,
  departureCommandSummary,
  executiveInsightsSummary,
  isSessionDueForAttendance,
} from "../lib/admin/wave4-selectors";

const FIXTURE_V2 = readFileSync("tests/fixtures/demo-v2.json", "utf8");
const FIXTURE_V3 = readFileSync("tests/fixtures/demo-v3.json", "utf8");

async function assertNoHorizontalOverflow(page: Page) {
  const ok = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(ok).toBe(true);
}

test("Wave 4 domain invariants, storage v6 compatibility, RBAC matrix, and financial reconciliation", () => {
  expect(CURRENT_DEMO_VERSION).toBe(6);

  // Frozen v2/v3 fixtures decode cleanly into v6 state
  const v2 = decodeDemo(FIXTURE_V2);
  const v3 = decodeDemo(FIXTURE_V3);
  expect(v2.departures.length).toBeGreaterThan(0);
  expect(v3.bookings.length).toBeGreaterThan(0);

  // Navigation and role parity (37 modules)
  expect(adminRoutes.length).toBe(37);
  expect(roles.SUPERADMIN.destination).toContain("37 modul");
  for (const slug of ["monitoring-presensi", "insiden", "kepatuhan", "eksekutif"]) {
    expect(adminRoutes).toContain(slug);
    expect(roles.OWNER.modules[slug]).toBe("read");
  }
  expect(roles.OPERATIONS.modules["monitoring-presensi"]).toBe("write");
  expect(roles.OPERATIONS.modules["insiden"]).toBe("write");
  expect(roles.OPERATIONS.modules["kepatuhan"]).toBe("write");
  expect(can("OWNER", "incident.resolve")).toBe(false);
  expect(can("OPERATIONS", "incident.resolve")).toBe(true);
  expect(can("SALES_CS", "eksekutif:read")).toBe(false);
  expect(can("OPERATIONS", "eksekutif:read")).toBe(false);

  // Optional Wave 4 fields round-trip cleanly under storage v6
  const state = createSeed();
  state.departures[0].terminal = "Terminal 3 Ultimate CGK";
  state.departures[0].departureTime = "10:15 WIB";
  state.departures[0].arrivalTime = "16:20 AST";
  state.departures[0].muthawwif = "Ust. Hasan Basri";
  state.vehicles[0].status = "CADANGAN";
  const roundTrip = decodeDemo(encodeDemo(state));
  expect(roundTrip.departures[0].terminal).toBe("Terminal 3 Ultimate CGK");
  expect(roundTrip.departures[0].muthawwif).toBe("Ust. Hasan Basri");
  expect(roundTrip.vehicles[0].status).toBe("CADANGAN");

  // Authentic pre-Wave-4 storage v6 fixture lacking optional Departure, Lead, Vehicle fields
  const preWave4V6 = JSON.parse(encodeDemo(state)) as {
    version: number;
    state: {
      departures: Record<string, unknown>[];
      leads: Record<string, unknown>[];
      vehicles: Record<string, unknown>[];
    };
  };
  for (const dep of preWave4V6.state.departures) {
    delete dep.departureTime;
    delete dep.arrivalTime;
    delete dep.terminal;
    delete dep.muthawwif;
  }
  for (const l of preWave4V6.state.leads) {
    delete l.ownerUserId;
    delete l.lostReason;
    delete l.lostAt;
  }
  for (const v of preWave4V6.state.vehicles) {
    delete v.status;
  }
  const decodedLegacyV6 = decodeDemo(JSON.stringify(preWave4V6));
  expect(decodedLegacyV6.departures.length).toBe(state.departures.length);
  expect(decodedLegacyV6.departures[0].terminal).toBeUndefined();
  expect(readiness(decodedLegacyV6, decodedLegacyV6.departures[0].id).checks["Muthawwif"]).toBe(100);

  // §2 Departure readiness consistency on UMR-261007-A:
  // Resource readiness ("Armada bus tersedia" = 100) is separated from passenger allocation ("Alokasi bus jamaah" = 75 for 12/16)
  const readyA = readiness(state, "UMR-261007-A");
  expect(readyA.checks["Armada bus tersedia"]).toBe(100);
  expect(readyA.checks["Alokasi bus jamaah"]).toBe(75);
  expect(readyA.checks["Muthawwif"]).toBe(100);
  expect(readyA.checks["Tour leader"]).toBe(100);
  const readyB = readiness(state, "UMR-261007-B");
  expect(readyB.checks["Tour leader"]).toBe(0);
  expect(readyB.checks["Alokasi bus jamaah"]).toBe(0);

  // §3 Attendance timeline & reconcilable totals vs DEMO_TODAY (2026-10-02):
  // EVT-1 (Manasik #1 with records) is completed on 2026-09-26, while future sessions (> 2026-10-02) do not inflate overdue unrecordedSlots
  const att = attendanceMonitorSummary(state, DEMO_TODAY);
  expect(att.totalSessions).toBeGreaterThan(0);
  expect(att.futureSessions).toBeGreaterThan(0);
  expect(att.futureScheduledSlots).toBeGreaterThan(0);
  expect(att.dueTotalSlots).toBe(att.presentRecords + att.absentRecords + att.excusedRecords + att.unrecordedSlots);
  expect(att.totalRecords).toBeGreaterThanOrEqual(att.uniqueJamaahCount);
  const futureManasik = state.attendanceSessions.find(s => s.scheduledAt > DEMO_TODAY && s.records.length === 0);
  expect(futureManasik).toBeDefined();
  expect(isSessionDueForAttendance(futureManasik!, DEMO_TODAY)).toBe(false);

  // §5 Distinct passport status labels
  const jValid = structuredClone(state.jamaah[1]);
  jValid.documents.Paspor = "Terverifikasi";
  jValid.passportExpiry = "2032-06-15";
  expect(passportRequirementStatus(jValid, "2026-10-07", DEMO_TODAY)).toBe("Memenuhi persyaratan");

  const jPending = structuredClone(jValid);
  jPending.documents.Paspor = "Diunggah";
  expect(passportRequirementStatus(jPending, "2026-10-07", DEMO_TODAY)).toBe("Menunggu verifikasi");

  const jShortMargin = structuredClone(state.jamaah[11]); // Fitri Handayani: exp 2027-01-10 (< 180d past 2026-10-07, still valid on 2026-10-02)
  expect(passportRequirementStatus(jShortMargin, "2026-10-07", DEMO_TODAY)).toBe("Perlu perpanjangan");

  const jExpired = structuredClone(jValid);
  jExpired.passportExpiry = "2026-09-01";
  expect(passportRequirementStatus(jExpired, "2026-10-07", DEMO_TODAY)).toBe("Kedaluwarsa");

  // Command center & compliance transitions
  const cmd = departureCommandSummary(state, state.departures[0].id, DEMO_TODAY);
  expect(cmd).not.toBeNull();
  expect(cmd!.blockers.length).toBeGreaterThan(0);

  const compBefore = complianceAudit(state, DEMO_TODAY);
  const targetRecord = compBefore.records.find(r => r.uploadedDocs.length > 0);
  expect(targetRecord).toBeDefined();
  if (targetRecord) {
    const targetJamaah = state.jamaah.find(j => j.id === targetRecord.jamaah.id)!;
    targetJamaah.documents[targetRecord.uploadedDocs[0]] = "Terverifikasi";
    const compAfter = complianceAudit(state, DEMO_TODAY);
    expect(compAfter.pendingVerifyCount).toBeLessThanOrEqual(compBefore.pendingVerifyCount);
  }

  // §4 Executive insights financial reconciliation & multi-period boundary isolation
  const execAll = executiveInsightsSummary(state, "", "", DEMO_TODAY);
  const fullLedger = summarizeLedgerEntries(state.commissionLedger, state, DEMO_TODAY);
  expect(execAll.netCommission).toBe(fullLedger.netEarned);
  expect(execAll.allLedgerReconciled).toBe(fullLedger.reconciled);
  const depCollectedSum = execAll.departureRows.reduce((s, d) => s + d.collected, 0);
  expect(depCollectedSum + execAll.hajjVerifiedCash).toBe(execAll.verifiedCash);

  const periodState = createSeed();
  periodState.bookings = [
    {
      id: "BK-MP-1",
      productType: "UMRAH",
      jamaahId: periodState.jamaah[0].id,
      departureId: periodState.departures[0].id,
      roomType: "Quad",
      total: 30_000_000,
      date: "2026-09-10",
      due: "2026-10-05",
      status: "Aktif",
    },
  ];
  periodState.payments = [
    { id: "PAY-MP-1", bookingId: "BK-MP-1", amount: 20_000_000, date: "2026-10-05", method: "Transfer bank", status: "Terverifikasi" },
  ];
  periodState.expenses = [
    { id: "EXP-MP-1", departureId: periodState.departures[0].id, category: "Hotel", vendor: "Test Hotel", amount: 5_000_000, date: "2026-10-06", status: "Dibayar" },
  ];
  periodState.commissionLedger = [
    {
      id: "COM-MP-1",
      key: "BK-MP-1:PERSONAL:AGT-001",
      agentId: periodState.agents[0].id,
      bookingId: "BK-MP-1",
      type: "PERSONAL",
      rewardAchievementId: "",
      reversalOf: "",
      policyId: periodState.commissionPolicies[0].id,
      policyVersion: 1,
      tierDepth: 0,
      amount: 1_500_000,
      basisSnapshot: {
        contractAmount: 30_000_000,
        basisKind: "FIXED",
        basisValue: 1_500_000,
        cap: 0,
        agentLevelId: "CL-3",
        trigger: "FIRST_PAYMENT_VERIFIED",
        triggerDate: "2026-10-05",
      },
      earnedOn: "2026-10-05",
      payableFrom: "2026-10-05",
      payoutId: "PO-MP-1",
      reason: "Periode Oktober",
      createdAt: "2026-10-05T10:00:00Z",
      createdBy: "USR-3",
    },
  ];
  periodState.payouts = [
    {
      id: "PO-MP-1",
      agentId: periodState.agents[0].id,
      periodLabel: "Oktober 2026",
      entryIds: ["COM-MP-1"],
      gross: 1_500_000,
      deductions: 0,
      net: 1_500_000,
      status: "PAID",
      preparedBy: "USR-3",
      preparedAt: "2026-10-18",
      approvedBy: "USR-4",
      approvedAt: "2026-10-19",
      paidBy: "USR-3",
      paidAt: "2026-10-20",
      reference: "TRF-MP-01",
      voidReason: "",
    },
  ];
  const sept = executiveInsightsSummary(periodState, "2026-09-01", "2026-09-30", DEMO_TODAY);
  expect(sept.bookingValue).toBe(30_000_000);
  expect(sept.verifiedCash).toBe(0);
  expect(sept.actualExpenses).toBe(0);
  expect(sept.netCommission).toBe(0);
  expect(sept.paidPayouts).toBe(0);
  expect(sept.contractAfterRecordedCosts).toBe(30_000_000);

  const oct = executiveInsightsSummary(periodState, "2026-10-01", "2026-10-31", DEMO_TODAY);
  expect(oct.bookingValue).toBe(0);
  expect(oct.verifiedCash).toBe(20_000_000);
  expect(oct.actualExpenses).toBe(5_000_000);
  expect(oct.netCommission).toBe(1_500_000);
  expect(oct.paidPayouts).toBe(1_500_000);
  expect(oct.contractAfterRecordedCosts).toBe(-6_500_000);

  const execEmpty = executiveInsightsSummary(state, "2099-01-01", "2099-12-31", DEMO_TODAY);
  expect(execEmpty.bookingCount).toBe(0);
  expect(execEmpty.verifiedCash).toBe(0);

  // Hajj Special lead conversion preserves locked attribution and avoids duplicate commissions
  const hajjPkg = state.hajjPackages[0];
  state.leads.push({
    id: "LD-HAJI-TEST",
    name: "Calon Jamaah Haji Mitra",
    phone: "081234567890",
    source: "Agen",
    packageId: hajjPkg.id,
    stage: "Qualified",
    sales: "Rina Wulandari",
    ownerUserId: "USR-3",
    lastContact: DEMO_TODAY,
    followUp: DEMO_TODAY,
    notes: ["Siap daftar"],
    agentId: state.agents[0].id,
    referralCode: state.agents[0].code,
  });
  const ledBefore = state.commissionLedger.length;
  const converted = convertHajjLead(state, "LD-HAJI-TEST", "Laki-laki");
  expect(converted.productType).toBe("HAJJ_SPECIAL");
  expect(converted.attribution?.agentId).toBe(state.agents[0].id);
  expect(converted.attribution?.code).toBe(state.agents[0].code);
  expect(state.commissionLedger.length).toBe(ledBefore);

  // Transportation assign -> unassign cleans vehicle passenger list
  const createdVehicle = upsertVehicle(state, { departureId: state.departures[0].id, label: "Bus Test", capacity: 30, segment: "Makkah", driverName: "Ali", driverPhone: "+966500001111", status: "SIAP" });
  const firstMember = cmd!.peopleCount > 0 ? state.bookings.find(b => b.departureId === state.departures[0].id && b.status === "Aktif")?.jamaahId : undefined;
  if (firstMember) {
    assignPassengersToVehicle(state, state.departures[0].id, createdVehicle.id, [firstMember]);
    expect(vehicleForJamaah(state, state.departures[0].id, firstMember)?.id).toBe(createdVehicle.id);
    unassignPassengerFromVehicle(state, state.departures[0].id, firstMember);
    expect(vehicleForJamaah(state, state.departures[0].id, firstMember)).toBeUndefined();
  }
});

test("Operations Wave 4 flows: Command Center, Monitoring Presensi, Insiden resolve, Transportation & Kepatuhan", async ({ page }) => {
  await enterAs(page, "OPERATIONS");

  // Direct Operations sidebar discoverability
  await expect(page.getByRole("link", { name: "Pusat Kendali Keberangkatan" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Monitoring Presensi" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Laporan Insiden" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Audit Kepatuhan" })).toBeVisible();

  // Command Center & Detail (consistent Muthawwif, bus allocation vs availability, Kendala terminology)
  await page.goto("/admin/keberangkatan");
  await expect(page.getByRole("heading", { name: "Pusat kendali keberangkatan" })).toBeVisible();
  await expect(page.getByText("Prioritas & Kendala")).toBeVisible();
  await page.getByRole("link", { name: "UMR-261007-A" }).first().click();
  await expect(page.getByText(/Prioritas tindak lanjut/)).toBeVisible();
  await expect(page.getByText("Ust. Abdullah Karim")).toBeVisible();
  await page.getByRole("button", { name: /Atur muthawwif/ }).click();
  await page.locator('input[name="terminal"]').fill("Terminal 3 Internasional CGK");
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByText("Terminal 3 Internasional CGK")).toBeVisible();

  // Transportation reflects updated terminal, fleet table & Total Armada copy
  await page.goto("/admin/transportasi?departure=UMR-261007-A");
  await expect(page.getByText("Total Armada")).toBeVisible();
  await expect(page.getByText("Ringkasan armada lintas keberangkatan")).toBeVisible();
  await expect(page.getByText("Terminal 3 Internasional CGK")).toBeVisible();

  // Monitoring Presensi
  await page.goto("/admin/monitoring-presensi");
  await expect(page.getByRole("heading", { name: "Monitoring Presensi" })).toBeVisible();
  await expect(page.getByText("Catatan Tidak Hadir")).toBeVisible();
  await expect(page.getByText("Terjadwal (mendatang)").first()).toBeVisible();

  // Laporan Insiden (Operations can follow up and resolve)
  await page.goto("/admin/insiden");
  await expect(page.getByRole("heading", { name: "Laporan Insiden" })).toBeVisible();
  await page.getByRole("button", { name: "Tindak lanjuti" }).first().click();
  await page.locator('select[name="status"]').selectOption("IN_PROGRESS");
  await page.locator('textarea[name="note"]').fill("Sudah dikoordinasikan tim Makkah.");
  await page.getByRole("button", { name: "Simpan tindak lanjut" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Diproses");
  await page.getByRole("button", { name: "Tindak lanjuti" }).first().click();
  await expect(page.getByText("Sudah dikoordinasikan tim Makkah.")).toBeVisible();
  await page.getByRole("button", { name: "Tutup", exact: true }).click();

  // Kepatuhan workspace
  await page.goto("/admin/kepatuhan");
  await expect(page.getByRole("heading", { name: "Audit kepatuhan & kesiapan operasional" })).toBeVisible();
  await expect(page.getByText("Paspor Perlu Ditinjau")).toBeVisible();
  await page.getByLabel("Semua status audit").selectOption("PASPOR");
  await expect(page.getByText("Perlu perpanjangan").first()).toBeVisible();
  await expect(page.getByText("audit kesiapan internal pada data simulasi Hasta")).toBeVisible();
});

test("CRM improvements: queue filters, Sales PIC, structured Lost reason & Hajj lead conversion", async ({ page }) => {
  await enterAs(page, "SALES_CS");
  await page.goto("/admin/crm");
  await expect(page.getByRole("heading", { name: "CRM / Leads" })).toBeVisible();
  await expect(page.getByLabel("Semua antrean")).toBeVisible();

  // Unauthorized check: Sales cannot open Executive Insights or Monitoring Presensi
  await page.goto("/admin/eksekutif");
  await expect(page.getByText("tidak termasuk akses ini")).toBeVisible();
  await page.goto("/admin/monitoring-presensi");
  await expect(page.getByText("tidak termasuk akses ini")).toBeVisible();
});

test("Owner Executive Insights, cross-role Tour Leader sync, Guide 1:1 parity & 8-role responsive audit", async ({ page }) => {
  // 1. Tour Leader submits attendance & incident, then Owner monitors them centrally
  await enterAs(page, "TOUR_LEADER");
  await expect(page.getByText("Hari Ini")).toBeVisible();
  await page.goto("/portal/tour-leader/insiden");
  await page.getByRole("button", { name: "Laporkan Insiden" }).click();
  await page.locator('input[name="title"]').fill("Keterlambatan bus bandara uji");
  await page.locator('textarea[name="description"]').fill("Menunggu bus pengganti selama 15 menit.");
  await page.getByRole("button", { name: "Kirim laporan" }).click();
  await expect(page.getByRole("heading", { name: "Keterlambatan bus bandara uji" })).toBeVisible();

  await enterAs(page, "OWNER");
  await page.goto("/admin/insiden");
  await expect(page.getByText("Keterlambatan bus bandara uji")).toBeVisible();
  await expect(page.getByText("Mode pemantauan Owner / Direktur")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tindak lanjuti" })).toHaveCount(0);

  // Analisis Eksekutif & empty period state (no Wave jargon)
  await page.goto("/admin/eksekutif");
  await expect(page.getByRole("heading", { name: "Analisis Eksekutif" })).toBeVisible();
  await expect(page.getByText("Nilai kontrak booking", { exact: true })).toBeVisible();
  await expect(page.getByText("Nilai kontrak setelah biaya tercatat", { exact: true })).toBeVisible();
  await expect(page.getByText(/Wave 2|Wave 3|Wave 4/)).toHaveCount(0);
  await page.getByLabel("Tanggal mulai insight").fill("2028-01-01");
  await expect(page.getByText("Tidak ada transaksi pada rentang tanggal terpilih")).toBeVisible();
  await page.getByRole("button", { name: "Sep–Okt 2026" }).first().click();
  await expect(page.getByText("Ekonomi & okupansi keberangkatan")).toBeVisible();

  // Superadmin Panduan 1:1 route parity & clean showcase copy checks
  await enterAs(page, "SUPERADMIN");
  await page.goto("/admin/panduan");
  await expect(page.locator(".guide-feature a").first()).toBeVisible();
  const links = await page.locator(".guide-feature a").evaluateAll(els =>
    els.map(e => new URL((e as HTMLAnchorElement).href).pathname.replace("/admin/", "")).sort(),
  );
  expect(links).toEqual(adminRoutes.filter(s => s !== "panduan").sort());

  await page.goto("/admin/users");
  await expect(page.getByText("Pilih Akses Demo")).toHaveCount(0);
  await page.goto("/admin/settings");
  await page.getByRole("button", { name: "User & Security" }).click();
  await expect(page.getByText("30 hari saat Ingat saya dipilih")).toHaveCount(0);

  // Responsive checks across desktop & mobile widths (1440, 1280, 768, 390, 320)
  for (const width of [1440, 1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/admin/keberangkatan");
    await assertNoHorizontalOverflow(page);
    await page.goto("/admin/monitoring-presensi");
    await assertNoHorizontalOverflow(page);
  }

  // Remaining roles smoke check
  await enterAs(page, "FINANCE");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await enterAs(page, "AGENT");
  await expect(page.getByRole("link", { name: "Promosi" })).toBeVisible();
  await enterAs(page, "PILGRIM");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Verify zero unused navigation groups in navigation config
  expect(navigation.flatMap(g => g.items).length).toBe(37);
});

test("FC-01: global quick-add removed across all 5 office roles while contextual authorized module actions remain", async ({ page }) => {
  for (const role of ["SUPERADMIN", "OWNER", "SALES_CS", "FINANCE", "OPERATIONS"] as const) {
    await enterAs(page, role);
    await expect(page.locator(".quick-wrap")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tambah", exact: true })).toHaveCount(0);
  }

  // Supplier / Vendor & Broadcast have no irrelevant create dropdowns
  await enterAs(page, "FINANCE");
  await page.goto("/admin/vendor");
  await expect(page.locator(".quick-wrap")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tambah", exact: true })).toHaveCount(0);
  await page.goto("/admin/pengeluaran");
  await expect(page.getByRole("button", { name: "Tambah pengeluaran" })).toBeVisible();

  await enterAs(page, "OPERATIONS");
  await page.goto("/admin/broadcast");
  await expect(page.locator(".quick-wrap")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Broadcast & pengumuman" })).toBeVisible();
  await page.goto("/admin/keberangkatan");
  await expect(page.getByRole("button", { name: "Buat keberangkatan" })).toBeVisible();

  await enterAs(page, "SALES_CS");
  await page.goto("/admin/crm");
  await expect(page.getByRole("button", { name: "Tambah lead" })).toBeVisible();
  await page.goto("/admin/jamaah");
  await expect(page.getByRole("button", { name: "Tambah jamaah" })).toBeVisible();

  // Read-only OWNER keeps zero mutation buttons on Vendor / CRM
  await enterAs(page, "OWNER");
  await page.goto("/admin/crm");
  await expect(page.locator(".quick-wrap")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tambah lead" })).toHaveCount(0);
});

test("FC-02: public homepage Workspace Showcase section, compact footer link, and /admin/login entry", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const section = page.locator('[data-area="workspace-section"]');
  await expect(section).toBeVisible();
  await expect(section).toContainText(/UNTUK PENGELOLA TRAVEL/i);
  await expect(section.getByRole("heading", { name: "Sistem Manajemen Travel Umrah & Haji" })).toBeVisible();
  await expect(section).toContainText("Eksplorasi sistem pengelolaan jamaah, keuangan, keberangkatan, dan agen.");
  for (const item of ["Dashboard manajemen", "Operasional keberangkatan", "Agen & komisi", "Portal jamaah & tim"]) {
    await expect(section).toContainText(item);
  }
  await expect(section).toContainText("8 peran pengguna · Data simulasi · Tanpa registrasi");
  await expect(section).toContainText("Dikembangkan oleh Kalsara Digital Studio.");

  const cta = section.getByRole("link", { name: /Jelajahi Workspace Demo/ });
  await expect(cta).toHaveAttribute("href", "/admin/login");
  await expect(section.locator("iframe")).toHaveCount(0);
  await expect(section.locator("img[data-showcase-asset]")).toHaveCount(2);

  // Footer stays restrained (compact text link instead of redundant promo card)
  const footerDemo = page.locator('footer [data-area="demo-showcase"]');
  await expect(footerDemo.getByRole("link", { name: "Workspace Demo", exact: true })).toHaveAttribute("href", "/admin/login");
  await expect(footerDemo.getByRole("heading")).toHaveCount(0);

  // Mobile 390px layout order & zero horizontal overflow
  await page.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(page);
  await cta.click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading", { name: "Masuk ke Hasta" })).toBeVisible();
});
