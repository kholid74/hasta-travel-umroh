# HT-SC-02C — Wave 2 Implementation Report: Tour Leader & Departure Operations

- **Date:** 2026-12-15
- **Branch:** `main`
- **Baseline Commit:** `01e7eaecf23374ee6c60289c70b7f778bfc8d5f5`
- **Status:** Ready for owner review (`HT-SC-02C — WAVE 2 IMPLEMENTED`; uncommitted working tree, no push/deploy performed)

---

## 1. Executive Summary

Wave 2 replaces the remaining M4.2 Tour Leader placeholders (`Rombongan`, `Presensi`, `Insiden`) and hardcoded single-bus/Tour Leader mocks with a shared, cross-role field operations layer stored in `DemoState` at **storage version v5**.

Operations can now assign and swap real Tour Leaders per departure, manage multi-vehicle transportation with capacity guards, monitor field attendance sessions, acknowledge/resolve incidents, and publish audience-scoped announcements. Tour Leaders gain a mobile-first 5-tab workspace (`Hari ini`, `Rombongan`, `Presensi`, `Insiden`, `Lainnya` + secondary routes `itinerary`, `perlengkapan`, `pengumuman`, `riwayat`) synced directly with Operations, Owner monitoring, and the Jamaah Portal (`Beranda` and `Perjalanan`).

---

## 2. Implemented Features

### 2.1 Tour Leader Portal (`components/portal/TourLeaderPortal.tsx`, `PortalScreen.tsx`)
- **Primary Bottom Navigation (5 items):** `Hari ini`, `Rombongan`, `Presensi`, `Insiden`, `Lainnya`.
- **Secondary Contextual / Lainnya Views:** `Pelaksanaan Itinerary` (`/portal/tour-leader/itinerary`), `Kesiapan Perlengkapan` (`/portal/tour-leader/perlengkapan`), `Pengumuman Operasional` (`/portal/tour-leader/pengumuman`), `Riwayat Tugas` (`/portal/tour-leader/riwayat`), plus `Kontak Operasional` (`/portal/tour-leader/kontak` aliased in `app/portal/[[...path]]/page.tsx`).
- **Hari Ini (`/portal/tour-leader`):** Assigned departure switcher (`Berangkat`, `Persiapan`, `Selesai` and honest empty state when unassigned), simulated timeline & current journey day computed against `DEMO_TODAY` (`2026-10-02`), jamaah headcount, latest attendance summary, open/in-progress incident counter, readiness alerts, and direct links to field workflows.
- **Rombongan (`/portal/tour-leader/rombongan`):** Departure-scoped participant manifest with search, bus filter, and `Semua` / `Perlu cek` chips; shows Makkah & Madinah rooms, bus allocation, masked passport/document readiness, and emergency contact details (`Rincian operasional peserta` modal). Excludes financial records, invoices, and NIK.
- **Presensi (`/portal/tour-leader/presensi`):** Create new sessions (`AIRPORT`, `BUS`, `HOTEL`, `ACTIVITY`, `MANASIK`) scoped to assigned departures, switch sessions, search/filter by status (`Semua`, `Belum dicatat`, `Hadir`, `Izin`, `Tidak hadir`), record individual or confirmed bulk `Hadir` attendance with actor & timestamp, and deduplicate session/participant keys.
- **Insiden (`/portal/tour-leader/insiden`):** Filter by `OPEN`, `IN_PROGRESS`, `RESOLVED`; submit new incident reports linked to departure, category, severity (`LOW`–`HIGH`), optional affected jamaah, and description; view coordination timeline (`Riwayat koordinasi & tindak lanjut`) and append Tour Leader field condition notes (`add note`, without resolution permission).
- **Itinerary, Perlengkapan, Pengumuman, Riwayat:** Record day-by-day execution (`Belum dimulai`, `Berlangsung`, `Selesai`) separating `jamaahUpdate` (shown in Jamaah Portal) from `internalNote` (Tour Leader & Operations only), view per-departure equipment readiness, inspect published departure/TL announcements, and browse completed departures.

### 2.2 Shared Tour Leader Assignment & Field Operations (`lib/admin/field-operations.ts`)
- Replaced hardcoded Tour Leader persona (`Fajar Hidayat` / finance mock) with relational `tourLeaderAssignments` (`ACTIVE` and `REPLACED` audit history) referencing stable user IDs (`USR-6`).
- Synchronized manasik check-ins (`toggleManasikWithAttendance`) so manasik attendance toggles mirror into `AttendanceSession` records of kind `MANASIK`.

### 2.3 Backoffice Integration & Owner Monitoring
- **`components/admin/Departures.tsx`:** Added TL & open-incident columns to the departures table (`/admin/keberangkatan`), live TL assignment modal (`assignTourLeader` / `unassignTourLeader`) with history, `Presensi & Itinerary` monitoring tab, and `Insiden` follow-up/resolution workflow (`/admin/keberangkatan/<id>` -> `Insiden` tab -> `Tindak lanjuti` modal).
- **`components/admin/Operations.tsx`:** Replaced hardcoded single-bus UI in `transportasi` with multi-vehicle CRUD (`upsertVehicle`), vehicle capacity validation, and multi-passenger allocation (`assignPassengersToVehicle`) synced to `jamaah.bus`. Linked `manasik` attendance toggles via `toggleManasikWithAttendance`.
- **`components/admin/Communication.tsx`:** Extended broadcasts with `audience` (`ALL_JAMAAH`, `DEPARTURE`, `TOUR_LEADER`, `AGENT`), `departureId` selector, `title`, and `DRAFT` vs `PUBLISHED` lifecycle while preserving preview and simulated send actions.
- **`components/admin/RoleDashboards.tsx`:** Added concise Owner & Operations operational cards showing active departures (`Berangkat`), attendance exceptions (`ABSENT`), unassigned departures, and open/high-priority incidents.

### 2.4 Jamaah Portal & Portal Polish (`PilgrimPortal.tsx`, `AgentPortal.tsx`)
- **`PilgrimPortal.tsx`:** Displays live assigned Tour Leader (or honest unassigned notice), vehicle & driver info, public `jamaahUpdate` itinerary notes (excluding `internalNote`), and `PUBLISHED` announcements targeted to the active pilgrim's departure (`visibleAnnouncementsForPilgrim`, excluding `DRAFT` and unrelated departures). Confidential incident records are never exposed.
- **Portal wording alignment (§16):** Removed visible `PII masking` label (`Nomor telepon disamarkan`) and rendered `ACTIVE` account status as `Aktif` in `AgentPortal.tsx`.

---

## 3. Existing Domain Reuse & Extensions

### Reused Entities & Services
- `departures`, `packages`, `manasik`, `bookings`, `jamaah`, `users`, `equipments`, `equipmentHandovers`, `documents`, `activityLogs`, `roles`, `can`, `applyAction`, `formatDateId`, `DEMO_TODAY`.

### New Domain Extensions (`content/admin/types.ts`, `lib/admin/field-operations.ts`)
- `tourLeaderAssignments: TourLeaderAssignment[]` — relational TL binding and swap history.
- `vehicles: Vehicle[]` — multi-bus fleet records, vehicle codes, routes, capacities, and driver info per departure.
- `attendanceSessions: AttendanceSession[]` — normalized field attendance headers and per-participant status entries.
- `incidents: Incident[]` — field incident reports with immutable `updates` trail (`OPEN` -> `IN_PROGRESS` -> `RESOLVED`).
- `itineraryProgress: ItineraryProgress[]` — non-destructive overlay separating `jamaahUpdate` from `internalNote` without mutating template `packages.itinerary`.
- Extended `BroadcastMessage` fields: `title`, `audience`, `departureId`, `status` (`DRAFT` | `PUBLISHED`), `publishedAt`, `actorId`.

Justification: Existing v4 `DemoState` stored bus names as free text on `Jamaah`, lacked normalized session attendance, incidents, TL bindings, itinerary runtime updates, and draft/published audience scoping on broadcasts.

---

## 4. Storage Version & Migration Decisions

- **Actual Storage Version:** `CURRENT_DEMO_VERSION = 5` (bumped from `v4` in `lib/admin/migrations.ts` and `lib/admin/persistence.ts`).
- **Roadmap Reconciliation:** Updated `docs/HASTA_V2_ROADMAP.md` and `docs/HASTA_V2_DATA_CONTRACTS.md` so schema `v5` maps to HT-SC-02C Wave 2, while future planned versions (M3.3 Commissions, M4.1 Inventory/Vendor/Finance, M5.2 Portal enhancements) shift to `v6`/`v7`/`v8`.
- **Deterministic Idempotent Migration (`steps[4]` for `v4 -> v5`):**
  - Preserves existing v4 records without resetting demo data.
  - Backfills `tourLeaderAssignments`, infers `vehicles` per departure from existing `jamaah.bus` strings (`Bus 01`/`Bus 02`), generates initial `MANASIK` `attendanceSessions` matching existing `manasik.attendees`, initializes empty/safe arrays for `incidents` and `itineraryProgress`, and upgrades legacy `broadcasts` safely.
  - Runtime decoder invariants (`decodeDemo`) validate finite positive vehicle capacities and reject duplicate `(sessionId, jamaahId)` attendance entries.
- **Seed Data (`content/admin/seed.ts`):**
  - Assigns `USR-6` (`Ust. Harun Rasyid`) to `departures[0]` (`UMR-261007-A`, `Persiapan`), `departures[6]` (`UMR-260929-G`, `Berangkat`), and `departures[7]` (`UMR-260910-H`, `Selesai`), leaving `departures[1..5]` unassigned.
  - Seeds coherent `vehicles`, `attendanceSessions` (`PRESENT`/`EXCUSED`/`ABSENT`), `incidents` (`IN_PROGRESS` `INC-101`, `OPEN` `INC-102`, `RESOLVED` `INC-103`), `itineraryProgress`, and targeted `PUBLISHED` + `DRAFT` broadcasts.

---

## 5. Role & Permission Changes (`content/admin/roles.ts`)

Added 7 scoped actions:
- `departure.assign_tl` -> `OPERATIONS` (plus `SUPERADMIN` via `"*"`)
- `transport.assign` -> `OPERATIONS`
- `attendance.record` -> `TOUR_LEADER`, `OPERATIONS`
- `incident.report` -> `TOUR_LEADER`, `OPERATIONS`
- `incident.resolve` -> `OPERATIONS` only (Tour Leader cannot resolve incidents)
- `itinerary.update` -> `TOUR_LEADER`, `OPERATIONS`
- `broadcast.publish` -> `OPERATIONS`, `SALES_CS`

All Tour Leader mutations verify active TL assignment (`ACTIVE` record in `tourLeaderAssignments`) on the target departure.

---

## 6. Cross-Role Demonstration & Negative Checks

Verified end-to-end via automated browser & domain tests in `tests/ht_sc_02c_wave2.spec.ts` using shared browser `DemoState` without resetting state between roles:

- **Demo A (Assignment):** Operations assigns/swaps TL on `UMR-261007-A`; TL sees assigned departure & manifest; Jamaah `JMH-10281` sees `Ust. Harun Rasyid` in `Perjalanan`.
- **Demo B (Attendance):** TL creates attendance session (`Naik Bus Terminal 3 Wave 2`) and records participant status; Operations sees updated attendance counts in `/admin/keberangkatan/[id]`.
- **Demo C (Incident):** TL reports `Koper tertukar Wave 2`; Operations transitions it to `RESOLVED` (`Selesai`); TL sees `Selesai` after reload; Owner dashboard displays active incident metrics; Jamaah does not see confidential incidents.
- **Demo D (Announcement):** Operations publishes a departure-targeted announcement (`Pengumuman Wave 2 Dep0`) and keeps a draft (`Draft pengingat pelunasan internal`); target pilgrim `JMH-10281` sees published announcement while unrelated-departure pilgrim `JMH-10297` and draft viewers do not.
- **Demo E (Departure Preparation / Fleet):** Operations creates `Bus 03 Eksekutif`, allocates `JMH-10281`, and both TL `Rombongan` and Jamaah `Perjalanan` sync immediately.
- **Negative Guards Verified:**
  - Unassigned departure access and cross-departure attendance/incident/itinerary mutations throw permission/assignment errors.
  - Duplicate attendance entries within a session are prevented (updated cleanly / deduplicated).
  - TL attempting `incident.resolve` fails (`OPERATIONS` required).
  - Exceeding vehicle capacity fails capacity validation.
  - Internal staff `internalNote` never leaks to Jamaah Portal.
  - v2, v3, and v4 saved payloads migrate deterministically to v5 while retaining business totals.

---

## 7. Validation Commands & Results

Executed after the final edit on `main` (`01e7eaecf23374ee6c60289c70b7f778bfc8d5f5` + Wave 2 changes):

| Check | Command | Scope | Result |
|---|---|---|---|
| TypeScript | `npm run typecheck` | Full repo (`next typegen && tsc --noEmit`) | **PASS** (0 errors) |
| ESLint | `npm run lint` | Full repo (`eslint`) | **PASS** (0 errors, 0 warnings) |
| Production Build | `npm run build` | Full Next.js 16.3.4 Turbopack production build | **PASS** (30/30 static + dynamic routes) |
| Targeted Playwright Suite | `tests/ht_sc_02c_wave2.spec.ts`, `tests/ht_sc_02b_wave1.spec.ts`, `tests/ht_sc_02b_r1.spec.ts`, `tests/m3_1_gateway.spec.ts`, `tests/m3_2_agents.spec.ts` | 31 unit, migration, gateway, Wave 1, R1 & Wave 2 tests | **31 / 31 PASS** (0 failed, 0 skipped) |

Note: Full `npm run test:admin` E2E suite was excluded per Wave 2 scope guardrails.

---

## 8. Visual Evidence (`docs/ht_sc_02c/screenshots/`)

All 14 screenshots were generated via production `next start` and visually inspected:
- `tl-hari-ini.png` (390px) — Tour Leader home hero, departure selector, timeline, KPI cards, bottom nav.
- `tl-rombongan.png` (390px) — Rombongan manifest, bus filter, readiness summary, masked emergency/passport info.
- `tl-presensi-sessions.png` (390px) — Attendance session creation button and session cards.
- `tl-presensi-recording.png` (390px) — Per-participant attendance status toggles (`Hadir`, `Izin`, `Tidak hadir`).
- `tl-insiden-list.png` (390px) — Incident cards with severity, status chips, and detail trigger.
- `tl-insiden-detail.png` (390px) — Incident history timeline modal layered cleanly above bottom navigation.
- `tl-itinerary.png` (390px) — Day-by-day itinerary progress cards separating public update vs internal note.
- `mobile-320-tl-hari-ini.png` (320px) — Narrow viewport fit with zero horizontal overflow and intact bottom nav.
- `desktop-1280-tl-hari-ini.png` (1280px) — Desktop portal centered content and persistent bottom nav bar.
- `jamaah-perjalanan-updated.png` (390px) — Jamaah Perjalanan live schedule, hotel, and countdown.
- `targeted-announcement.png` (390px) — Jamaah Perjalanan showing assigned TL `Ust. Harun Rasyid`, `Bus 01`, and targeted departure announcement.
- `ops-tl-assignment.png` (1280px) — Operations departure detail showing assigned TL (`Aktif`) and `Ubah Tour Leader` action.
- `ops-attendance.png` (1280px) — Operations `Presensi & Itinerary` monitoring table.
- `ops-incident-followup.png` (1280px) — Operations `Tindak lanjuti` incident follow-up modal.

---

## 9. Remaining Limitations & Deferred Scope

- **Existing Office Incident Follow-up Path:** Operations and Owner monitor attendance exceptions and active incidents from `/admin/dashboard` quick links and `/admin/keberangkatan`, and perform attendance inspection and Operations-only incident resolution inside `/admin/keberangkatan/<id>` (`Presensi & Itinerary` and `Insiden` tabs via `Tindak lanjuti`).
- **Deferred Backlog Assigned to HT-SC-02E (Wave 4):**
  - Centralized Monitoring Presensi.
  - Centralized Laporan Insiden.
  - Direct backoffice navigation.
  - Departure Command Center integration.
  - Cross-role backoffice discoverability audit.
- **Other Deferred Wave Boundaries:** M3.3 Agent Commissions & Payouts and Agent Promotional Toolkit remain deferred beyond Wave 2 (`HT-SC-02D` / Wave 3).
- **Unrun Validation:** Full `npm run test:admin` regression suite was not run per task guardrails; only the 31 targeted unit/migration/portal/gateway/Wave 2 specs were executed.
- **Persona Constraint:** Login gateway keeps single seeded TL persona (`USR-6`) consistent with `tests/m3_1_gateway.spec.ts` assertions.

---

## 10. Changed Files & Git Status

### Modified Tracked Files (18)
- `app/portal/[[...path]]/page.tsx`
- `components/admin/Communication.tsx`
- `components/admin/Departures.tsx`
- `components/admin/Operations.tsx`
- `components/admin/RoleDashboards.tsx`
- `components/portal/AgentPortal.tsx`
- `components/portal/PilgrimPortal.tsx`
- `components/portal/PortalScreen.tsx`
- `content/admin/roles.ts`
- `content/admin/seed.ts`
- `content/admin/types.ts`
- `docs/HASTA_V2_DATA_CONTRACTS.md`
- `docs/HASTA_V2_ROADMAP.md`
- `lib/admin/migrations.ts`
- `lib/admin/persistence.ts`
- `tests/ht_sc_02b_wave1.spec.ts`
- `tests/m3_1_gateway.spec.ts`
- `tests/m3_2_agents.spec.ts`

### New Milestone Files
- `components/portal/TourLeaderPortal.tsx`
- `lib/admin/field-operations.ts`
- `tests/ht_sc_02c_wave2.spec.ts`
- `docs/ht_sc_02c/screenshots/*.png` (14 screenshots)
- `HT_SC_02C_WAVE2_IMPLEMENTATION_REPORT.md` (this report)

### Preserved Unrelated Owner / Prior Files (Untouched)
- `HT_REL_01_RELEASE_PREFLIGHT_REPORT.md`
- `HT_SC_02A_SHOWCASE_FEATURE_AUDIT.md`
- `hasta-docs-dan-contoh-pdf.zip`
- `hasta-m2-review.zip`
- `hasta-payment-history-review.zip`
- `new_feature_instruction.md`
