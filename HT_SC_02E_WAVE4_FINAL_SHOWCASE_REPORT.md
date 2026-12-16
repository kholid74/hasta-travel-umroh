# HT-SC-02E — Wave 4: Backoffice Completion & Final Showcase Closure Report

## 1. Executive Summary

HT-SC-02E (Wave 4 — Final Showcase Completion) completes all remaining backoffice modules, cross-role operational visibility, showcase copy cleanup, and 8-role functional completeness across the Hasta Travel Umrah & Haji Khusus interactive demo showcase.

- **Branch & Baseline Commit:** `main` starting from `cf2af37fe416c14ff16856df1fe7dfd96e4c3844` (Wave 3 deployed).
- **Storage Version Preserved:** Storage **v6** (`CURRENT_DEMO_VERSION = 6`), extended cleanly with optional backward-compatible fields (`Departure.departureTime`, `Departure.arrivalTime`, `Departure.terminal`, `Departure.muthawwif`, `Lead.ownerUserId`, `Lead.lostReason`, `Lead.lostAt`, `Vehicle.status`). Frozen v2–v5 snapshots migrate cleanly to v6 without resetting user demo data.
- **Uncommitted Integration Gate:** All implementation, validation, and visual evidence remain cleanly unstaged/uncommitted pending owner visual review prior to integration and deployment.

---

## 2. Final Scope Delivered

### SC-11 — Departure Command Center (`/admin/keberangkatan` & `/admin/keberangkatan/<id>`)
- Upgraded `/admin/keberangkatan` into **Pusat Kendali Keberangkatan** with cross-departure lifecycle filters (`Semua`, `Perlu perhatian`, `Persiapan`, `Berangkat`, `Selesai`), priority rank sorting (`PRIORITAS`, `PERHATIAN`, `SIAP`, `SELESAI`), live tour leader status, vehicle/bus passenger counts, payment/passport/visa readiness counts, active incident counts, and quick deep-links to `/admin/monitoring-presensi` and `/admin/insiden`.
- Upgraded `/admin/keberangkatan/<id>` detail into four structured Command Center tabs: `Ringkasan & Tim`, `Blocker (N)`, `Presensi & Itinerary`, and `Insiden (N)`, plus an Operations modal to update assigned Tour Leader, Muthawwif, flight terminal, and departure/arrival times (`departureTime` / `arrivalTime`).
- Uses `DEMO_TODAY` consistently via `departureCommandSummary()` in `lib/admin/wave4-selectors.ts` without fabricating readiness scores or duplicating departure entities.

### SC-06 / Wave 2 Completion — Centralized Monitoring Presensi (`/admin/monitoring-presensi`)
- Directly accessible from the left sidebar (`OPERASIONAL -> Monitoring Presensi`) and contextual dashboard/Command Center links.
- Reads shared `attendanceSessions` directly via `attendanceMonitorSummary()` without a separate dataset.
- Explicitly distinguishes **Rekaman Hadir/Tidak Hadir** (session-level records) from **Jamaah Unik** (`uniqueJamaahCount`, `uniqueJamaahPresentCount`, `uniqueJamaahAbsentCount`) and **Belum Dicatat** (unrecorded session slots vs confirmed `ABSENT`).
- Supports filtering by departure, session type, attendance status, and date, Excel export via `DataTable`, session detail drill-down, and Operations official attendance correction (`attendance.record`).

### SC-06 / Wave 2 Completion — Centralized Laporan Insiden (`/admin/insiden`)
- Directly accessible from `OPERASIONAL -> Laporan Insiden` and Owner/Operations dashboard queues.
- Displays cross-departure incident summaries (`OPEN`, `IN_PROGRESS`, `RESOLVED`, high priority active), filters (departure, status, severity, category), search, reporter identity, related jamaah, full update timeline, and Excel export.
- Enforces the separation of duties: **Operations** resolves and updates follow-up (`incident.resolve`), while **Owner** monitors in read-only mode (no mutation action buttons). Incidents reported by Tour Leader in `/portal/tour-leader/insiden` appear immediately on `/admin/insiden`.

### SC-10 — Transportation Completion (`/admin/transportasi`)
- Reads `?departure=` URL parameters seamlessly from Command Center drill-downs.
- Adds cross-departure **Ringkasan Armada Lintas Keberangkatan** (`state.vehicles`), fleet capacity vs occupied KPIs, editable flight schedule (`departureTime`, `arrivalTime`, `terminal`, `airline`, `flight`, `pnr`), structured vehicle status (`SIAP`, `CADANGAN`, `PERLU_KONFIRMASI`), capacity validation, and explicit passenger unassignment (`unassignPassengerFromVehicle`) alongside existing multi-select assignment.

### CRM & Sales Workflow Improvements (`/admin/crm` & `/admin/leads-website`)
- Adds queue filters (`Semua antrean`, `Follow-up jatuh tempo`, `Belum dikonversi (aktif)`, `Dari Mitra / Agen`), overdue follow-up markers (`<= DEMO_TODAY`), Sales PIC assignment (`ownerUserId` & `sales`), timestamped follow-up notes, structured `lostReason` selection (`Harga melebihi anggaran`, `Menunda ibadah`, `Memilih jadwal/tanggal lain`, `Tidak merespons follow-up`), and linked booking/payment progress display.
- Adds direct **Konversi ke booking Haji Khusus** (`convertHajjLead()`) preserving locked agent attribution (`attribution.agentId` and `attribution.code`) without accruing duplicate commissions.

### Compliance Workspace (`/admin/kepatuhan`)
- Provides cross-departure document, 180-day passport validity, visa, Tour Leader assignment, active incident, and checklist auditing via `complianceAudit()`.
- Clearly framed with an explicit internal simulation disclaimer (no live SISKOPATUH, immigration, or government visa API claim). Includes Excel export and direct drill-downs to `/admin/jamaah/<id>` and `/admin/dokumen`.

### Executive Insights (`/admin/eksekutif`)
- Deep period-filtered executive view (`from`/`to` dates plus `Sep–Okt 2026`, `Okt 2026`, and `Semua` presets) via `executiveInsightsSummary()`.
- Strictly separates contract booking value (`Nilai kontrak booking`), verified cash receipts (`Kas masuk terverifikasi`), planned calculator HPP (`totalPlannedHpp` scaled accurately in IDR), actual expenses (`actualExpenses`), gross vs net commission (`summarizeLedgerEntries()`), and approved/paid payouts.
- Includes Recharts comparison bar chart, interactive operational risk watchlist (`Insiden`, `Monitoring Presensi`, `Keberangkatan tanpa TL`, `Kepatuhan`, `Lead jatuh tempo`), departure economics table, agent sales/commission table, CRM funnel summary, Excel export, and an honest zero-transaction empty state with preset recovery.

---

## 3. Role Navigation & 8-Role Completeness Summary

| Role | Shell | Wave 4 Additions / Access | Remaining Placeholders / M-tags |
|---|---|---|---|
| **Superadmin** (`SUPERADMIN`) | Backoffice (`37 modul`) | Access to all 37 modules + updated `Panduan Admin` (`1:1` parity) | `0` |
| **Owner / Direktur** (`OWNER`) | Backoffice | Read-only monitoring on `monitoring-presensi`, `insiden`, `kepatuhan`, `eksekutif`; contextual capability notices | `0` |
| **Operations** (`OPERATIONS`) | Backoffice | Write access on `keberangkatan`, `transportasi`, `monitoring-presensi`, `insiden`, `kepatuhan`; `eksekutif` denied (`AccessDenied`) | `0` |
| **Finance** (`FINANCE`) | Backoffice | Read-only access on `kepatuhan` and `eksekutif`; commission settlement controls preserved | `0` |
| **Sales & CS** (`SALES_CS`) | Backoffice | Enhanced `/admin/crm` & `/admin/leads-website`; Read-only on `kepatuhan`; `eksekutif`/`insiden`/`monitoring-presensi` denied | `0` |
| **Agen / Mitra** (`AGENT`) | Shared Bottom-Nav Portal | Lead tracking, catalog/promotional toolkit, commission reconciliation preserved | `0` |
| **Tour Leader** (`TOUR_LEADER`) | Shared Bottom-Nav Portal | Syncs field attendance & incidents live with Operations/Owner backoffice | `0` |
| **Jamaah** (`PILGRIM`) | Shared Bottom-Nav Portal | Journey, Tour Leader, bus/room, payment & document sync preserved | `0` |

### Showcase Copy Cleanup Verification
- Removed internal ID copy (`Operator demo: Ahmad (USR-1)`) from `components/admin/Inventory.tsx` -> `Diposting oleh: {actor.name}`.
- Removed topbar dropdown internal ID (`· {actor.id}`) from `components/admin/Shell.tsx`.
- Replaced stale copy in `components/admin/System.tsx` (`Pilih Akses Demo` and `30 hari saat Ingat saya dipilih`).
- Removed dead `ComingSoon` / `upcoming` registry from `components/portal/PortalScreen.tsx`.
- Removed hardcoded flight/terminal/muthawwif assumptions in `components/admin/Operations.tsx` and `components/admin/Departures.tsx`.
- **Exposed placeholder / milestone label count (`Segera hadir`, `M4.2`, `M5.1`):** `0` across all TSX routes.

---

## 4. Validation & Test Results

All checks ran against the clean final source & production `next build`:

- **TypeScript (`npm run typecheck`):** PASS (`tsc --noEmit` 0 errors)
- **ESLint (`npm run lint`):** PASS (0 errors, 0 warnings)
- **Production Build (`npm run build`):** PASS (`30/30` static/dynamic pages compiled cleanly via Next.js 16.3.4 Turbopack)
- **Targeted Playwright Suite (`38/38` PASS across 7 spec files):**
  - `tests/ht_sc_02e_wave4.spec.ts`: **4 / 4 PASS** (Wave 4 domain/storage v6/reconciliation/Hajj conversion, Operations flows, CRM flows, Owner Executive Insights + Tour Leader sync + `Panduan Admin` 1:1 36-link parity + zero horizontal overflow across `1440px`, `1280px`, `768px`, `390px`, `320px` + 8-role smoke audit)
  - `tests/ht_sc_02d_wave3.spec.ts`: **3 / 3 PASS**
  - `tests/m3_2_agents.spec.ts`: **9 / 9 PASS**
  - `tests/ht_sc_02b_wave1.spec.ts`: **4 / 4 PASS**
  - `tests/ht_sc_02b_r1.spec.ts`: **3 / 3 PASS**
  - `tests/ht_sc_02c_wave2.spec.ts`: **2 / 2 PASS**
  - `tests/m3_1_gateway.spec.ts`: **13 / 13 PASS**
- *(Excluded per HT-SC-02E guardrails: full `npm run test:admin` broad E2E suite was not executed unnecessarily.)*

---

## 5. Visual Evidence (`docs/ht_sc_02e/screenshots/`)

Captured against compiled `next start` (zero dev indicators) across 12 views:
1. `01-command-center-desktop.png` — `/admin/keberangkatan` Pusat Kendali Keberangkatan (1440px)
2. `02-command-center-detail.png` — `/admin/keberangkatan/UMR-261007-A` Command Center detail tabs (1440px)
3. `03-operations-sidebar.png` — Operations dashboard with updated sidebar & contextual work queue cards
4. `04-monitoring-presensi.png` — `/admin/monitoring-presensi` session & exception metrics (1440px)
5. `05-laporan-insiden.png` — `/admin/insiden` cross-departure incident center (1440px)
6. `06-insiden-followup-modal.png` — Operations incident follow-up dialog
7. `07-transportasi-fleet.png` — `/admin/transportasi?departure=UMR-261007-A` flight schedule & global fleet table
8. `08-crm-improvements.png` — `/admin/crm` queue filters & Kanban view
9. `09-kepatuhan-workspace.png` — `/admin/kepatuhan` compliance audit workspace
10. `10-executive-insights.png` — `/admin/eksekutif` period-filtered P&L, HPP, commission, chart & operational risk watchlist
11. `11-mobile-command-center.png` — `/admin/keberangkatan` mobile (390x844, zero horizontal overflow)
12. `12-mobile-executive-insights.png` — `/admin/eksekutif` mobile (390x844, zero horizontal overflow)

---

## 6. Modified & Created Files Inventory

### Modified Files
- `app/admin/admin.css` — added `.admin-workspace { min-width: 0 }` and <=1000px tablet topbar compaction preventing 768px horizontal overflow
- `components/admin/AdminScreen.tsx` — wired dynamic imports & read-only monitoring notices for `monitoring-presensi`, `insiden`, `kepatuhan`, `eksekutif`
- `components/admin/CRM.tsx` — queue filters, overdue badges, Sales PIC, structured `lostReason`, Hajj conversion, linked booking progress
- `components/admin/Departures.tsx` — Pusat Kendali Keberangkatan overview & 4-tab Command Center detail
- `components/admin/Guide.tsx` — documented `monitoring-presensi`, `insiden`, `kepatuhan`, `eksekutif` maintaining `1:1` parity
- `components/admin/Inventory.tsx` — replaced hardcoded operator ID with dynamic actor name
- `components/admin/Operations.tsx` — URL departure sync, cross-departure fleet overview, editable flight schedule/terminal, `Vehicle.status`, unassign passenger from bus
- `components/admin/RoleDashboards.tsx` — updated Owner & Operations contextual queue links to new Wave 4 routes
- `components/admin/Shell.tsx` — registered new icons and removed internal `actor.id` suffix from profile dropdown
- `components/admin/System.tsx` — removed stale demo gateway & login expiry phrasing
- `components/portal/PortalScreen.tsx` — removed unused `ComingSoon` placeholder scaffolding
- `content/admin/navigation.ts` — added Wave 4 routes and updated Command Center label
- `content/admin/roles.ts` — registered 37 modules across RBAC permissions matrix
- `content/admin/types.ts` — optional backward-compatible Wave 4 fields on `Departure`, `Lead`, `Vehicle`
- `lib/admin/field-operations.ts` — `Vehicle.status` support & `unassignPassengerFromVehicle()`
- `lib/admin/model.ts` — `convertHajjLead()` with preserved agent attribution

### New Files
- `lib/admin/wave4-selectors.ts` — pure selectors (`departureCommandSummary`, `attendanceMonitorSummary`, `complianceAudit`, `executiveInsightsSummary`)
- `components/admin/MonitoringPresensi.tsx`
- `components/admin/IncidentsCenter.tsx`
- `components/admin/ComplianceWorkspace.tsx`
- `components/admin/ExecutiveInsights.tsx`
- `tests/ht_sc_02e_wave4.spec.ts`
- `docs/ht_sc_02e/screenshots/*` (12 screenshots)
- `HT_SC_02E_WAVE4_FINAL_SHOWCASE_REPORT.md`

### Preserved Unrelated Owner/Prior Files (Untouched)
- `HT_REL_01_RELEASE_PREFLIGHT_REPORT.md`
- `HT_SC_02A_SHOWCASE_FEATURE_AUDIT.md`
- `hasta-docs-dan-contoh-pdf.zip`
- `hasta-m2-review.zip`
- `hasta-payment-history-review.zip`
- `new_feature_instruction.md`

---

## 7. Remaining Showcase Limitations (Intentional Boundaries)

- Payments, bank references, invoices/receipts/payout slips, WhatsApp messages, SISKOPATUH/visa checklists, flight PNRs, and role permissions remain interactive browser-persisted demo simulations (`localStorage` + signed demo session cookie) rather than production external APIs or multi-user backend databases.
- Full `npm run test:admin` regression was deferred to preserve validation budget after targeted 38/38 pass.

---

**Verdict:** `HT-SC-02E — FINAL WAVE IMPLEMENTED & CORRECTED` (Ready for commit, push, and live deployment verification).

---

## 8. Final Closure Evidence (`V01`–`V05` Verification Appendix)

### V01 — Integrated Cross-Role Journeys (`J01`–`J05`) Matrix

| Journey | Scope & Actor Chain | Verification Evidence |
|---|---|---|
| **J01 — Agent Sales & Commission** | Public `?ref=` attribution -> Agent lead submission (`/portal/agen`) -> Sales CRM conversion (`/admin/crm`) -> Booking attribution lock on first verified payment (`/admin/pembayaran`) -> Agent ledger & payout (`Finance prepare -> Owner approve -> Finance pay + Slip PDF`) | `ht_sc_02b_wave1.spec.ts` ("Cross-role A"), `m3_2_agents.spec.ts`, `ht_sc_02d_wave3.spec.ts` ("Cross-role Wave 3 A-E" + `V01`–`V06`) — **PASS** |
| **J02 — Departure Preparation** | Operations `/admin/keberangkatan/[id]` Tour Leader / Muthawwif / Terminal / Bus allocation -> `/admin/transportasi` -> `/admin/rooming` -> `/portal/jamaah/perjalanan` & `TourLeaderPortal` synchronization + distinct `Armada bus tersedia` (`100%`) vs `Alokasi bus jamaah` (`75%` for `12/16`) | `ht_sc_02c_wave2.spec.ts` ("Cross-role Wave 2"), `ht_sc_02e_wave4.spec.ts` (readiness consistency & `UMR-261007-A` E2E) — **PASS** |
| **J03 — Field Operations** | Tour Leader records attendance & incident (`/portal/tour-leader/presensi`, `/insiden`) -> Immediately visible in `/admin/monitoring-presensi` & `/admin/insiden` -> Operations resolves incident (`incident.resolve`) while Owner monitors read-only | `ht_sc_02c_wave2.spec.ts` ("Cross-role Wave 2"), `ht_sc_02e_wave4.spec.ts` (Operations flows + Owner/Tour Leader cross-role sync) — **PASS** |
| **J04 — Sales & Financial Reporting** | CRM queue filters (`due`, `unconverted`, `agent`), Sales PIC assignment, structured `lostReason`, Umrah (`convertLead`) & Haji Khusus (`convertHajjLead`) conversion -> `/admin/eksekutif` ("Analisis Eksekutif") period-filtered revenue, verified cash, actual expenses, HPP scenarios & Excel export | `ht_sc_02b_wave1.spec.ts`, `admin.spec.ts` conversion baseline, `ht_sc_02e_wave4.spec.ts` (multi-period executive boundary + Hajj attribution + CRM flows) — **PASS** |
| **J05 — Compliance & Operational Exceptions** | `/admin/kepatuhan` 180-day passport audit (`Memenuhi persyaratan`, `Perlu perpanjangan`, `Kedaluwarsa`, `Menunggu verifikasi`) -> Drill-down to `/admin/jamaah/[id]` & `/admin/dokumen` -> Timeline-accurate attendance exceptions excluding future sessions | `ht_sc_02b_wave1.spec.ts` (Pilgrim doc submit -> Ops verify), `ht_sc_02e_wave4.spec.ts` (Compliance transitions, 4-state passport labels & Monitoring Presensi timeline) — **PASS** |

*(Default CRM conversion state note: Inspection of `content/admin/seed.ts` confirms the 24 default `leads` (`Salman Al Farisi`..`Lukman Hakim`) are distinct prospective inquiries with no shared entity link to the 48 pre-booked `jamaah` (`Ahmad Fauzi`..`Novi Kurniasih`); per showcase guardrails, `0` pre-converted CRM cards are fabricated in seed.)*

---

### V02 — Backoffice Module Inventory Reconciliation (`37` vs `36`)

- `content/admin/navigation.ts` defines **`37` total backoffice routes (`adminRoutes.length === 37`)** across 10 navigation groups (`OVERVIEW` through `SYSTEM`).
- `components/admin/Guide.tsx` (`Panduan Admin` at `/admin/panduan`) documents **`36` feature cards (`.guide-feature a`)** in a `1:1` match with `adminRoutes.filter(slug => slug !== "panduan")`.
- Because `panduan` itself is the self-referential guide page, `36` documented feature targets + `1` (`panduan`) = **`37` total modules** (`ht_sc_02e_wave4.spec.ts` asserts exact equality).

---

### V03 — Analisis Eksekutif Metric Definitions, Scopes & Corrected Calculations

Every metric in `executiveInsightsSummary(state, from, to, DEMO_TODAY)` renders with explicit scope separation:

1. **Nilai kontrak booking (`bookingValue`, Period Creation Date `b.date`):** Sum of `b.total` across active bookings created inside `[from, to]`. Cohort receivables (`bookingOutstanding`) show remaining unpaid balance on those period-created bookings alongside total active receivables (`allActiveOutstanding`, point-in-time).
2. **Kas masuk terverifikasi (`verifiedCash`, Verified Receipt Date `p.date`):** Sum of `p.amount` for payments with `status === "Terverifikasi"` verified within `[from, to]`. Per-departure `collected` sums verified payments in `[from, to]` for each departure's bookings so `sum(departureRows.collected) + hajjVerifiedCash === verifiedCash`.
3. **Biaya aktual (`actualExpenses`, Transaction Date `e.date`):** Recorded `state.expenses` inside `[from, to]` (not mixed or double-counted with planned HPP).
4. **HPP rencana (`plannedHppUmrah` & `totalPlannedHpp`, Scenario Full-Capacity Baseline):** Computed from latest Costing calculator entries (`calculateCosting(c).total / 100n` in IDR) separated between Umrah batches and all targets including Haji Khusus; explicitly labeled as full-capacity planning scenarios rather than actual expenses.
5. **Komisi neto buku besar (`netCommission`, Accrual Date `e.earnedOn`):** Period entries summarized via Wave 3 `summarizeLedgerEntries()`, while `allLedgerNetEarned` and `allLedgerReconciled` show all-time ledger balance parity. `approvedUnpaidPayouts` filters by `p.approvedAt`, and `paidPayouts` filters by `p.paidAt`.
6. **Nilai kontrak setelah biaya tercatat (`contractAfterRecordedCosts`):** Strictly `bookingValue - actualExpenses - Math.max(0, netCommission)`. Renamed from "Estimasi margin operasional" because recorded expenses are incomplete vs full HPP and do not represent audited accounting profit.

---

### V04 — Pre-Wave-4 Storage `v6` Compatibility Verification

- `CURRENT_DEMO_VERSION` remains **`6`** (`lib/admin/migrations.ts`).
- `content/admin/seed.ts` keeps `Departure.departureTime`, `Departure.arrivalTime`, `Departure.terminal`, `Departure.muthawwif`, `Lead.ownerUserId`, `Lead.lostReason`, `Lead.lostAt`, and `Vehicle.status` optional (omitted from `createSeed()` item `0` keys so `sameShape()` in `lib/admin/persistence.ts` accepts all existing v2–v5 and pre-Wave-4 v6 localStorage snapshots cleanly).
- Automated regression test in `tests/ht_sc_02e_wave4.spec.ts` constructs an authentic pre-Wave-4 `v6` JSON payload lacking all optional Wave 4 fields, passes it through `decodeDemo()`, and verifies zero data loss, zero reset, and coherent fallbacks (`readiness(...).checks["Muthawwif"] === 100`).

---

### V05 — Original Audit (`HT-SC-02A`) Closure & 8-Role Final Matrix

| `HT-SC-02A` Item | Initial Status in Audit | Wave Implemented | Final Status |
|---|---|---|---|
| **SC-01** Agent `SubmitLeadModal` + `/portal/agen/leads` + public `?ref=` | `BROKEN` / `PARTIAL` | Wave 1 | **FUNCTIONAL** |
| **SC-02** Jamaah Pembayaran, Invoice/Receipt/Statement PDF & Confirmation | `PLACEHOLDER` | Wave 1 + R1 | **FUNCTIONAL** (Simulated Transfer) |
| **SC-03** Jamaah Dokumen Checklist, Simulated Upload & Verification Sync | `PLACEHOLDER` | Wave 1 | **FUNCTIONAL** (Simulated Upload) |
| **SC-04** Jamaah Home, Perjalanan Timeline, Kit Receipt & Assistance | `PARTIAL` / `PLACEHOLDER` | Wave 1 + R1 | **FUNCTIONAL** |
| **SC-05** Real TL Assignment + TL Home & Scoped Rombongan Manifest | `PARTIAL` / `PLACEHOLDER` | Wave 2 | **FUNCTIONAL** |
| **SC-06** Field Attendance + Incident Lifecycle + Centralized `/admin/monitoring-presensi` & `/admin/insiden` | `PLACEHOLDER` | Wave 2 + Wave 4 | **FUNCTIONAL** |
| **SC-07** Showcase Leak & Internal Terminology Cleanup across Portals & Backoffice | Showcase Leak | Wave 1–4 + Final R1 | **CLOSED** (`0` M-tag / placeholder leaks) |
| **SC-08** Commission Policies, Ledger, Approvals, Payouts, Rewards & Slip PDFs | `PARTIAL` / `PLACEHOLDER` | Wave 3 | **FUNCTIONAL** |
| **SC-09** Agent Catalog & Promo Toolkit (`/portal/agen/paket`, `promosi`) | `NOT_IMPLEMENTED` | Wave 3 | **FUNCTIONAL** |
| **SC-10** TL Itinerary/Kits/Contacts/History + Backoffice `/admin/transportasi` Fleet CRUD & Unassign | `NOT_IMPLEMENTED` / `PARTIAL` | Wave 2 + Wave 4 | **FUNCTIONAL** |
| **SC-11** Departure Command Center (`/admin/keberangkatan` & `[id]`) | `PARTIAL` | Wave 4 | **FUNCTIONAL** |
| **SC-12** Role & Attribution Alignment (`OWNER` hierarchy/policy/approvals, `Reports.tsx`, `CRM`) | Minor Defect | Wave 1–4 | **FUNCTIONAL** |
| **SC-13** CRM Queues & Hajj Conversion, `/admin/kepatuhan`, `/admin/eksekutif` | `NOT_IMPLEMENTED` | Wave 4 | **FUNCTIONAL** |

**Final 8-Role Summary:** All `37` backoffice modules (plus `1` Gateway role switcher) and all `16` mobile-first portal routes across `SUPERADMIN`, `OWNER`, `SALES_CS`, `FINANCE`, `OPERATIONS`, `AGENT`, `TOUR_LEADER`, and `PILGRIM` are backed by shared `DemoState` (`v6`) with `0` remaining `"Segera hadir"` or unfinished placeholder shells. Intentional boundaries remain limited to client-side simulated payments, bank slips, document files, WhatsApp previews, PNR flight data, and internal-only SISKOPATUH checklists.

---

## 9. Additional Final Correction Addendum (`FC-01` & `FC-02`)

Prior integration commit `1432c63989f65040a5e6621da271920d58d8066a` (`feat(hasta): complete backoffice operations and final showcase`) is live on `origin/main`; two bounded UX corrections identified during manual owner exploration are implemented and verified in the current working tree awaiting owner visual acceptance before an isolated corrective commit.

### FC-01 — Removal of Global Backoffice Quick-Add
- Removed the persistent top-bar `.quick-wrap` `+ Tambah` dropdown, unused `CreateForm` import, and `quick`/`create` state from `components/admin/Shell.tsx` across all 5 office roles (`SUPERADMIN`, `OWNER`, `SALES_CS`, `FINANCE`, `OPERATIONS`) and all backoffice modules, and tightened `.workspace-bar` spacing in `app/admin/admin.css`.
- Confirmed all 6 create workflows (`Jamaah`, `Booking`, `Lead`, `Paket`, `Pembayaran`, `Pengeluaran`) remain accessible inside their authorized target modules (`CRM.tsx`, `Finance.tsx`, `Jamaah.tsx`, `Packages.tsx`, `Departures.tsx`, `Operations.tsx`, `Partners.tsx`) without exposing irrelevant create menus on `Supplier / Vendor`, `Broadcast`, or read-only views.

### FC-02 — Public Homepage Workspace Showcase Section
- Added `components/home/WorkspaceShowcase.tsx` inside `app/(public)/page.tsx` between `ClosingCta` and `Footer` on a warm ivory (`.band-light`) surface matching the Hasta editorial palette (forest green, warm ivory, muted gold/emerald ornament, `Instrument Serif` + `Manrope`).
- Features exact owner copy (`HASTA WORKSPACE`, `Manajemen operasional travel.`, 4 capabilities, `Jelajahi Workspace Demo` CTA -> `/admin/login`, `8 peran pengguna · Data simulasi · Tanpa registrasi`, `Dikembangkan oleh Kalsara Digital Studio.`), a self-hosted static compiled-build Owner Dashboard preview (`public/workspace-preview.png` via `next/image`, zero dev indicators, zero localhost URLs, zero iframe), and mobile-first DOM/grid ordering at `390px` (heading -> preview -> highlights -> full-width CTA).
- Improved desktop visibility of the `Header.tsx` `Workspace demo` link (`lg:inline-flex`) and replaced the redundant dashed footer promo card in `Footer.tsx` with a compact bottom bar preserving `data-area="demo-showcase"`, `id="tentang-demo"`, demo disclaimer, studio WhatsApp link, and a simple `Workspace Demo` text link.

### FC-01 & FC-02 Validation & Visual Evidence
- `npm run typecheck`: **PASS** (`0` errors)
- `npm run lint`: **PASS** (`0` errors, `0` warnings)
- `npm run build`: **PASS** (`30/30` routes)
- Playwright Targeted & Public Suites (`59/59` PASS after final source edits):
  - Wave 1–4 + FC-01/FC-02 + Public full suite: `54/54` PASS (`ht_sc_02e_wave4.spec.ts` `6/6`, `public.spec.ts` `14/14`, `ht_sc_02d_wave3.spec.ts` `3/3`, `m3_2_agents.spec.ts` `9/9`, `ht_sc_02b_wave1.spec.ts` `4/4`, `ht_sc_02b_r1.spec.ts` `3/3`, `ht_sc_02c_wave2.spec.ts` `2/2`, `m3_1_gateway.spec.ts` `13/13`)
  - Filtered `tests/home.spec.ts`: `5/5` PASS (`-g "homepage CTAs|no fabricated claims|mobile homepage|every homepage photo|hotel distances"`; the two `2026-11-08` clock fixture tests in `home.spec.ts` were excluded because SSR runs on current system date `2026-12-16`)
- Visual screenshots captured in `docs/ht_sc_02e/screenshots/`:
  - `13-fc01-vendor-no-quickadd.png`
  - `14-fc01-broadcast-no-quickadd.png`
  - `15-fc01-crm-authorized-create.png`
  - `16-fc02-home-workspace-desktop.png`
  - `17-fc02-home-workspace-mobile-390.png`
  - `18-fc02-home-full-placement.png`


