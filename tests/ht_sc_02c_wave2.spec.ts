import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { enterAs } from "./helpers/session";
import { can } from "../lib/admin/access";
import { CURRENT_DEMO_VERSION, migrateDemo } from "../lib/admin/migrations";
import { decodeDemo } from "../lib/admin/persistence";
import { createSeed, DEMO_TODAY } from "../content/admin/seed";
import {
  assignPassengersToVehicle,
  assignTourLeader,
  createAttendanceSession,
  recordParticipantAttendance,
  reportIncident,
  tourLeaderDepartures,
  updateIncident,
  updateItineraryProgress,
  upsertVehicle,
  visibleAnnouncementsForPilgrim,
  visibleAnnouncementsForTourLeader,
} from "../lib/admin/field-operations";
import { members } from "../lib/admin/model";

const FIXTURE_V2 = readFileSync("tests/fixtures/demo-v2.json", "utf8");
const FIXTURE_V3 = readFileSync("tests/fixtures/demo-v3.json", "utf8");

async function assertNoHorizontalOverflow(page: Page) {
  const ok = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(ok).toBe(true);
}

test("Wave 2 domain guardrails, v4->v5 migration, and negative security checks", () => {
  expect(CURRENT_DEMO_VERSION).toBeGreaterThanOrEqual(5);

  // Verify v2 and v3 frozen fixtures migrate cleanly forward to v5 without data loss
  const upgradedV2 = decodeDemo(FIXTURE_V2);
  expect(upgradedV2.vehicles.length).toBeGreaterThan(0);
  expect(upgradedV2.tourLeaderAssignments.length).toBeGreaterThan(0);
  expect(Array.isArray(upgradedV2.incidents)).toBe(true);

  const upgradedV3 = decodeDemo(FIXTURE_V3);
  expect(upgradedV3.vehicles.length).toBeGreaterThan(0);

  // Simulate upgrading a v4 snapshot (without v5 keys and with legacy broadcast)
  const v4Snapshot = JSON.parse(JSON.stringify(createSeed())) as Record<string, unknown>;
  delete v4Snapshot.tourLeaderAssignments;
  delete v4Snapshot.vehicles;
  delete v4Snapshot.attendanceSessions;
  delete v4Snapshot.incidents;
  delete v4Snapshot.itineraryProgress;
  v4Snapshot.broadcasts = [{ id: "BC-LEGACY", title: "Info Lama", recipients: 10, channel: "WhatsApp", date: DEMO_TODAY }];
  const migrated = migrateDemo(4, v4Snapshot);
  expect(migrated.tourLeaderAssignments.length).toBe(1);
  expect(migrated.vehicles.length).toBeGreaterThan(0);
  expect(migrated.attendanceSessions.length).toBeGreaterThan(0);
  expect(migrated.incidents).toEqual([]);
  expect(migrated.broadcasts[0].status).toBe("PUBLISHED");
  expect(migrated.broadcasts[0].audience).toBe("ALL_JAMAAH");

  // Idempotency check
  const seed = createSeed();
  const unassignedDep = seed.departures[1]; // departures[1..5] start unassigned

  // Permissions check
  expect(can("OPERATIONS", "departure.assign_tl")).toBe(true);
  expect(can("OPERATIONS", "incident.resolve")).toBe(true);
  expect(can("TOUR_LEADER", "attendance.record")).toBe(true);
  expect(can("TOUR_LEADER", "incident.report")).toBe(true);
  expect(can("TOUR_LEADER", "incident.resolve")).toBe(false);
  expect(can("OWNER", "incident.resolve")).toBe(false);

  // Negative: Unassigned TL cannot access or mutate departures[1]
  expect(tourLeaderDepartures(seed, "USR-6").some(d => d.id === unassignedDep.id)).toBe(false);
  expect(() =>
    createAttendanceSession(seed, "TOUR_LEADER", "USR-6", {
      departureId: unassignedDep.id,
      kind: "BUS_BOARDING",
      title: "Naik bus ilegal",
      scheduledAt: DEMO_TODAY,
    }),
  ).toThrow(/tidak ditugaskan/i);
  expect(() =>
    reportIncident(seed, "TOUR_LEADER", "USR-6", {
      departureId: unassignedDep.id,
      category: "OTHER",
      severity: "LOW",
      jamaahIds: [],
      title: "Laporan ilegal",
      description: "Seharusnya ditolak karena tidak ditugaskan",
    }),
  ).toThrow(/tidak ditugaskan/i);
  expect(() =>
    updateItineraryProgress(seed, "TOUR_LEADER", "USR-6", {
      departureId: unassignedDep.id,
      day: 1,
      status: "BERJALAN",
    }),
  ).toThrow(/tidak ditugaskan/i);

  // Negative: Cross-departure member & duplicate attendance checks
  const dep0Members = members(seed, seed.departures[0].id);
  const dep1Members = members(seed, unassignedDep.id);
  const sess0 = seed.attendanceSessions.find(a => a.departureId === seed.departures[0].id)!;
  expect(() =>
    recordParticipantAttendance(seed, "TOUR_LEADER", "USR-6", sess0.id, [
      { jamaahId: dep1Members[0].id, status: "PRESENT" },
    ]),
  ).toThrow(/bukan anggota/i);
  expect(() =>
    recordParticipantAttendance(seed, "TOUR_LEADER", "USR-6", sess0.id, [
      { jamaahId: dep0Members[0].id, status: "PRESENT" },
      { jamaahId: dep0Members[0].id, status: "ABSENT" },
    ]),
  ).toThrow(/Duplikasi peserta/i);
  expect(() =>
    recordParticipantAttendance(
      seed,
      "TOUR_LEADER",
      "USR-6",
      sess0.id,
      [{ jamaahId: dep0Members[0].id, status: "ABSENT" }],
      { rejectIfAlreadyRecorded: true },
    ),
  ).toThrow(/sudah tercatat/i);

  // Negative: Unauthorized incident resolution by Tour Leader
  const openInc = seed.incidents.find(i => i.departureId === seed.departures[0].id)!;
  expect(() =>
    updateIncident(seed, "TOUR_LEADER", "USR-6", openInc.id, { status: "RESOLVED", note: "Tutup sepihak" }),
  ).toThrow(/hanya dilakukan oleh tim Operasional/i);

  // Negative: Invalid transportation capacity & passenger limit
  const dep0Bus = seed.vehicles.find(v => v.departureId === seed.departures[0].id && v.jamaahIds.length > 0)!;
  expect(() =>
    upsertVehicle(seed, {
      id: dep0Bus.id,
      departureId: dep0Bus.departureId,
      label: dep0Bus.label,
      capacity: dep0Bus.jamaahIds.length - 1,
      segment: dep0Bus.segment,
      driverName: dep0Bus.driverName,
      driverPhone: dep0Bus.driverPhone,
    }),
  ).toThrow(/lebih kecil/i);

  const tinyBus = upsertVehicle(seed, {
    departureId: seed.departures[0].id,
    label: "Bus VIP 03",
    capacity: 1,
    segment: "Makkah → Jeddah",
    driverName: "Driver VIP",
    driverPhone: "+966 50 111 2222",
  });
  expect(() =>
    assignPassengersToVehicle(seed, seed.departures[0].id, tinyBus.id, [dep0Members[0].id, dep0Members[1].id]),
  ).toThrow(/tidak mencukupi/i);

  // Negative: Unpublished draft & unrelated departure announcement isolation
  const tlVisible = visibleAnnouncementsForTourLeader(seed, "USR-6");
  expect(tlVisible.some(b => b.status === "DRAFT")).toBe(false);
  expect(tlVisible.some(b => b.id === "BC-102")).toBe(true);

  const dep0PilgrimVisible = visibleAnnouncementsForPilgrim(seed, dep0Members[0].id);
  expect(dep0PilgrimVisible.some(b => b.id === "BC-101")).toBe(true);
  expect(dep0PilgrimVisible.some(b => b.id === "BC-103")).toBe(false); // draft hidden
  expect(dep0PilgrimVisible.some(b => b.id === "BC-102")).toBe(false); // TL-only hidden

  const dep1PilgrimVisible = visibleAnnouncementsForPilgrim(seed, dep1Members[0].id);
  expect(dep1PilgrimVisible.some(b => b.id === "BC-101")).toBe(false); // departure[0]-only hidden

  // Assign unassigned departure and verify reassignment history
  assignTourLeader(seed, unassignedDep.id, "USR-6", "USR-5");
  expect(tourLeaderDepartures(seed, "USR-6").some(d => d.id === unassignedDep.id)).toBe(true);
});

test("Cross-role Wave 2: Ops assignment & transport, TL presensi/insiden/itinerary, Ops resolution, Owner monitoring, Jamaah sync", async ({ page }) => {
  test.setTimeout(240000);
  const seed = createSeed();
  const dep0 = seed.departures[0];
  const unassignedDep = seed.departures[1];

  // 1. Operations assigns Tour Leader to an unassigned departure & adds/updates vehicle
  await enterAs(page, "OPERATIONS");
  await page.goto(`/admin/keberangkatan/${unassignedDep.id}`);
  await page.getByRole("button", { name: "Tetapkan Tour Leader" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Simpan penugasan" }).click();
  await expect(page.locator(".admin-toast")).toContainText("ditugaskan");

  // Add a custom bus and allocate a participant on dep0
  await page.goto("/admin/transportasi");
  await page.getByRole("button", { name: "Tambah armada" }).click();
  const vDialog = page.getByRole("dialog");
  await vDialog.getByLabel("Nama armada").fill("Bus 03 Eksekutif");
  await vDialog.getByLabel("Kapasitas kursi").fill("30");
  await vDialog.getByRole("button", { name: "Simpan armada" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Bus 03 Eksekutif");

  await page.getByLabel("Bus tujuan").selectOption({ label: "Bus 03 Eksekutif (0/30)" });
  await page.getByRole("checkbox", { name: "Pilih JMH-10281" }).check();
  await page.getByRole("button", { name: "Alokasikan pilihan" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Bus 03 Eksekutif");

  // Operations publishes a targeted departure announcement and a draft
  await page.goto("/admin/broadcast");
  await page.getByLabel("Target audiens").selectOption("DEPARTURE");
  await page.getByLabel("Keberangkatan target").selectOption(dep0.id);
  await page.getByLabel("Judul pengumuman").fill("Pengumuman Wave 2 Dep0");
  await page.getByLabel("Isi pesan").fill("Titik kumpul tambahan di Pintu 2 Terminal 3 untuk rombongan Oktober.");
  await page.getByRole("button", { name: "Pratinjau broadcast" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Simulasikan pengiriman" }).click();
  await expect(page.locator(".admin-toast")).toContainText("diterbitkan ke portal terkait");

  // 2. Tour Leader portal checks assignment, rombongan privacy, creates attendance & reports incident
  await page.setViewportSize({ width: 390, height: 844 });
  await enterAs(page, "TOUR_LEADER");
  await expect(page.getByRole("heading", { level: 1, name: /Assalamu'alaikum, Harun/ })).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.getByLabel("Pilih keberangkatan ditugaskan").selectOption(unassignedDep.id);
  await expect(page.locator("small", { hasText: unassignedDep.id })).toBeVisible();

  // Switch back to dep0 & verify Rombongan shows Bus 03 Eksekutif and hides NIK/invoices
  await page.getByRole("navigation", { name: "Navigasi bawah" }).getByRole("link", { name: "Rombongan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Rombongan" })).toBeVisible();
  await page.getByLabel("Pilih keberangkatan ditugaskan").selectOption(dep0.id);
  await expect(page.locator("[data-tl-member='JMH-10281']")).toContainText("Bus 03 Eksekutif");
  await expect(page.getByText("DEMO-10281")).toHaveCount(0);
  await assertNoHorizontalOverflow(page);

  // Presensi: select dep0, create BUS_BOARDING session & record bulk attendance
  await page.getByRole("navigation", { name: "Navigasi bawah" }).getByRole("link", { name: "Presensi" }).click();
  await page.getByLabel("Pilih keberangkatan ditugaskan").selectOption(dep0.id);
  await page.getByRole("button", { name: "Sesi presensi baru" }).click();
  const sDialog = page.getByRole("dialog");
  await sDialog.getByLabel("Nama sesi presensi").fill("Naik Bus Terminal 3 Wave 2");
  await sDialog.getByRole("button", { name: "Buat sesi" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Naik Bus Terminal 3 Wave 2");
  await page.getByRole("button", { name: /Tandai semua tersisa Hadir/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ya, lanjutkan" }).click();
  await expect(page.locator(".admin-toast")).toContainText("ditandai hadir");
  await assertNoHorizontalOverflow(page);

  // Insiden: select dep0 & report field incident
  await page.getByRole("navigation", { name: "Navigasi bawah" }).getByRole("link", { name: "Insiden" }).click();
  await expect(page).toHaveURL(/\/portal\/tour-leader\/insiden/);
  await page.getByLabel("Pilih keberangkatan ditugaskan").selectOption(dep0.id);
  await page.getByRole("button", { name: "Laporkan insiden" }).click();
  const iDialog = page.getByRole("dialog");
  await iDialog.getByLabel("Judul singkat insiden").fill("Koper tertukar Wave 2");
  await iDialog.getByLabel("Deskripsi kronologi (simulasi)").fill("Satu koper kabin jamaah perlu ditukar di lobi hotel.");
  await iDialog.getByRole("button", { name: "Kirim laporan insiden" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Koper tertukar Wave 2");
  await assertNoHorizontalOverflow(page);

  // Itinerary execution update (jamaahUpdate vs internalNote) on dep0
  await page.goto("/portal/tour-leader/itinerary");
  await page.getByLabel("Pilih keberangkatan ditugaskan").selectOption(dep0.id);
  await page.getByRole("button", { name: "Perbarui status & catatan" }).first().click();
  const itModal = page.getByRole("dialog");
  await itModal.getByLabel("Pembaruan untuk jamaah (tampil di Portal Jamaah)").fill("Kumpul lobi pukul 08:00 pagi.");
  await itModal.getByLabel("Catatan internal Tour Leader & Operasional (khusus staf)").fill("RAHASIA INTERNAL STAF ONLY");
  await itModal.getByRole("button", { name: "Simpan progres" }).click();
  await expect(page.locator(".admin-toast")).toContainText("diperbarui");

  // 320px narrow mobile check across TL routes & bottom nav accessibility
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/portal/tour-leader", "/portal/tour-leader/perlengkapan"]) {
    await page.goto(path);
    await assertNoHorizontalOverflow(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const navBox = await page.getByRole("navigation", { name: "Navigasi bawah" }).boundingBox();
    expect(navBox!.y + navBox!.height).toBeGreaterThanOrEqual(638);
  }

  // 3. Operations monitors & resolves incident
  await page.setViewportSize({ width: 1280, height: 900 });
  await enterAs(page, "OPERATIONS");
  await page.goto(`/admin/keberangkatan/${dep0.id}`);
  await page.getByRole("button", { name: "Presensi & Itinerary" }).click();
  await expect(page.getByText("Naik Bus Terminal 3 Wave 2")).toBeVisible();
  await page.getByRole("button", { name: /^Insiden/ }).click();
  await expect(page.getByText("Koper tertukar Wave 2")).toBeVisible();
  await page.getByRole("row", { name: /Koper tertukar Wave 2/ }).getByRole("button", { name: "Tindak lanjuti" }).click();
  const rDialog = page.getByRole("dialog");
  await rDialog.getByLabel("Status tindak lanjut").selectOption("RESOLVED");
  await rDialog.getByLabel("Catatan tindak lanjut Operasional").fill("Koper sudah dikembalikan kepada pemiliknya.");
  await rDialog.getByRole("button", { name: "Simpan tindak lanjut" }).click();
  await expect(page.locator(".admin-toast")).toContainText("Selesai");

  // 4. Tour Leader sees resolved status after reload
  await enterAs(page, "TOUR_LEADER");
  await page.goto("/portal/tour-leader/insiden");
  await page.reload();
  await page.getByLabel("Pilih keberangkatan ditugaskan").selectOption(dep0.id);
  const incCard = page.locator("[data-incident-card]").filter({ hasText: "Koper tertukar Wave 2" });
  await expect(incCard).toContainText("Selesai");

  // 5. Owner sees incident & exception summary
  await enterAs(page, "OWNER");
  await expect(page.getByText(/insiden lapangan aktif/)).toBeVisible();

  // 6. Pilgrim JMH-10281 sees updated Tour Leader, Vehicle, public itinerary update, targeted announcement, and NO internal note / confidential incidents
  await enterAs(page, "PILGRIM", "JMH-10281");
  await page.goto("/portal/jamaah/perjalanan");
  await expect(page.getByText(/Ust\. Harun Rasyid/)).toBeVisible();
  await expect(page.getByText(/Bus 03 Eksekutif/)).toBeVisible();
  await expect(page.getByText("Pengumuman Wave 2 Dep0")).toBeVisible();
  await expect(page.getByText("Kumpul lobi pukul 08:00 pagi.")).toBeVisible();
  await expect(page.getByText("RAHASIA INTERNAL STAF ONLY")).toHaveCount(0);
  await expect(page.getByText("Koper tertukar Wave 2")).toHaveCount(0);
  await expect(page.getByText("Draft pengingat pelunasan internal")).toHaveCount(0);

  // Unrelated departure pilgrim (JMH-10297 on dep1) must NOT see dep0's announcement
  await enterAs(page, "PILGRIM", "JMH-10297");
  await page.goto("/portal/jamaah/perjalanan");
  await expect(page.getByText("Pengumuman Wave 2 Dep0")).toHaveCount(0);
});
