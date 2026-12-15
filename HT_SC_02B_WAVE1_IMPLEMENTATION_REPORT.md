# HT-SC-02B — Wave 1 Implementation Report

**Status:** `HT-SC-02B — WAVE 1 IMPLEMENTED`  
**Branch:** `main`  
**Baseline Commit:** `9c2249955ae3f55c9547da28360d17d5f22568c7`  
**Storage Version:** `v4` (unchanged — `CURRENT_DEMO_VERSION = 4`, no schema bump required)

---

## 1. Executive Summary

Wave 1 (`HT-SC-02B`) delivers complete, shared-state (`DemoState`) end-to-end workflows across **SC-01** (Agent lead submission repair, `/portal/agen/leads` tracker, public `?ref=` propagation), **SC-02** (Jamaah Pembayaran, simulated payment confirmation, Finance verification, Invoice/Statement/Receipt PDFs), **SC-03** (Jamaah Dokumen, self-scoped simulated document submission & resubmission, passport/visa visibility), and **SC-04** (Jamaah Beranda, Perjalanan, Perlengkapan & HandoverReceipt PDF, Profil & CS assistance), plus targeted attribution alignment (`isBookingAttributedToAgent`, `agentPilgrims`, `agentBookings`, `Reports.tsx`).

All changes reuse the existing browser persistence layer (`DEMO_STORAGE_KEY = "hasta-workspace-m1.1"`), financial calculators, inventory/handover PDF pipelines, and frozen `/admin/login` entry experience. Zero commits, pushes, deployments, or schema resets were performed.

---

## 2. Implemented Features

### SC-01 — Agent Portal Repair & Public Referral Integration
- **Lead Submission Repair ([lib/admin/model.ts](file:///C:/workspace/code/kalsara/hasta-travel-umroh/lib/admin/model.ts), [content/admin/roles.ts](file:///C:/workspace/code/kalsara/hasta-travel-umroh/content/admin/roles.ts), [components/portal/AgentPortal.tsx](file:///C:/workspace/code/kalsara/hasta-travel-umroh/components/portal/AgentPortal.tsx)):**
  - Granted `"lead.create"` exclusively to `roles.AGENT.actions`.
  - Replaced inline `SubmitLeadModal` state mutation with `submitAgentLead(s, actorAgentId, targetAgentId, input)`, enforcing matching active agent identity (`actorAgentId === targetAgentId`), active `Agent.accountStatus === "ACTIVE"`, duplicate active lead rejection (`agentId + packageId + normalizedPhone` where `stage !== "Lost"`), dynamic resolution of active `SALES_CS` assignee, and `followUp` computed relative to `DEMO_TODAY` (+2 days UTC).
- **Agent Submitted-Lead Tracker (`/portal/agen/leads`):**
  - Registered `leads` under `AGENT` routes in [app/portal/[[...path]]/page.tsx](file:///C:/workspace/code/kalsara/hasta-travel-umroh/app/portal/[[...path]]/page.tsx) and implemented `AgentLeads` in `components/portal/AgentPortal.tsx`, linked cleanly from `AgentHome` and `More` without overcrowding the 5-tab mobile bottom nav.
  - Displays agent-scoped leads, filter chips (`Semua`, `Proses`, `Booking`, `Lost`), interested package, submission/contact date, Sales PIC & follow-up schedule, stage badge, and converted booking ID/amount/payment status once Sales converts the lead in CRM.
- **Public `?ref=` Referral Integration ([lib/referral.ts](file:///C:/workspace/code/kalsara/hasta-travel-umroh/lib/referral.ts), [components/PublicReferral.tsx](file:///C:/workspace/code/kalsara/hasta-travel-umroh/components/PublicReferral.tsx)):**
  - Wrapped `(public)` layout in `<ReferralProvider>` (`app/(public)/layout.tsx`) to capture and validate `?ref=` against `ACTIVE` agent codes (checking browser `DemoState` first, falling back to `createSeed().agents`) and persist valid attribution in `sessionStorage` across public navigation.
  - Invalid/unknown `?ref=` values are ignored without mutating `localStorage` or attaching invalid referral codes.
  - Updated `DetailClient.tsx`, `KatalogClient.tsx`, `MobileConsultBar.tsx`, `SiteNav.tsx`, `Footer.tsx` (operator link only, preserving Kalsara studio link), `HomeHero.tsx`, `ClosingCta.tsx`, `HajiIntro.tsx`, and `app/(public)/kontak/page.tsx` via `usePublicReferral()` / `<OperatorWaLink>` to attach `referralCode` via `lib/whatsapp.ts`, while `DetailClient.tsx` and `KatalogClient.tsx` preserve `?ref=` query state and display `<ReferralSessionNotice />` explicitly noting WhatsApp-only attachment (never claiming automatic CRM lead creation).

### SC-02 — Jamaah Pembayaran & Financial Documents (`/portal/jamaah/pembayaran`)
- Replaced `M5.1` placeholder with `PilgrimPembayaran` in [components/portal/PilgrimPortal.tsx](file:///C:/workspace/code/kalsara/hasta-travel-umroh/components/portal/PilgrimPortal.tsx).
- Reuses `financialBalance`, `paymentStatus`, `PaymentHistory`, and `FinancialDocuments` (Invoice, Statement of Account, and verified Payment Receipt PDFs), plus Hajj Special currency assumption banners and cancelled-booking refund status handling.
- Added `"payment.submit_proof"` to `roles.PILGRIM.actions` and implemented `submitPilgrimPaymentConfirmation(s, actorPilgrimId, bookingId, input)` in `lib/admin/model.ts`:
  - Enforces self-owned active booking (`b.jamaahId === actorPilgrimId` and `b.status === "Aktif"`), supported simulated transfer methods (`Transfer bank`, `Virtual Account`, `Setoran tunai`), sample proof filename metadata (zero real bank file uploads), duplicate pending confirmation/reference prevention, and over-limit checks against `balance - pending`.
  - Records transactions with canonical `status: "Menunggu"`; pending submissions are tracked visibly without reducing verified `outstanding` or inflating `collected`.
- Enhanced Finance verification queue in [components/admin/Finance.tsx](file:///C:/workspace/code/kalsara/hasta-travel-umroh/components/admin/Finance.tsx) (`Verifikasi pembayaran`) to index and display `Payment.reference` under `Referensi` so pilgrim simulated proof metadata is immediately inspectable and searchable by Finance.

### SC-03 — Jamaah Dokumen (`/portal/jamaah/dokumen`)
- Replaced `M5.1` placeholder with `PilgrimDokumen` in `components/portal/PilgrimPortal.tsx`.
- Granted `"document.upload"` to `roles.PILGRIM.actions` and implemented self-scoped `submitPilgrimDocument(s, actorPilgrimId, targetJamaahId, docName, sampleLabel)` (blocks cross-pilgrim submissions, preserves `"Terverifikasi"`, always submits as `"Diunggah"`).
- Displays `documentPercent` progress bar, per-document badges, rejection guidance linking matching Operations rejection logs from `state.activities`, sample preset modal (never collecting real IDs), masked passport number (`maskSensitive`), validity check (`validPassport`), and read-only `Visa` details updated exclusively by Operations.

### SC-04 — Jamaah Beranda, Perjalanan, Perlengkapan & Profil
- **Beranda (`/portal/jamaah`):** Removed `upcoming.PILGRIM` placeholder list; renders booking switcher (when `pilgrimBookings.length > 1`), active/cancelled/Hajj registration status, `DEMO_TODAY`-based countdown (`H-X`), 4 live summary tiles (outstanding balance + pending count, doc verification %, visa status, kit allocation progress), nearest upcoming `Manasik` session, and dynamic next-action links.
- **Perjalanan (`/portal/jamaah/perjalanan`):** Derives live `Departure` flight/airline/PNR/origin, Makkah & Madinah hotel distances & accessibility, own Makkah/Madinah room numbers & roommates from `state.rooms`, `jamaah.bus` assignment, honest unassigned Tour Leader notice (`"Belum ditetapkan — koordinasi melalui tim operasional Hasta Travel"`, zero hardcoded `Fajar Hidayat`), `Manasik` attendance badges, daily `itinerary`, departure requirements, and `state.settings` operational contacts.
- **Perlengkapan (`/portal/jamaah/perlengkapan`) & Profil (`/portal/jamaah/profil`):** Enabled routes in `app/portal/[[...path]]/page.tsx` and linked from `Beranda`, `Perjalanan`, and `More`. Displays `kitAllocations` item breakdown (`delivered`, `remaining`, `allocationLabels`), handover history + `<HandoverReceipt>` PDF modal, masked sensitive identifiers (`nik`, `passport`), emergency & `family` group members, CS WhatsApp CTA, and clean announcement deferral notice (`state.broadcasts` lacks recipient targeting/body/published fields in v4).

### Targeted Attribution & Copy Alignment
- Added shared selectors `isBookingAttributedToAgent`, `agentBookings`, and `agentPilgrims` in `lib/admin/model.ts` (treating `Booking.attribution.agentId` as authoritative when present, falling back to `jamaah.agentId` only if `b.attribution` is absent), reused in `AgentPortal.tsx` and [components/admin/Reports.tsx](file:///C:/workspace/code/kalsara/hasta-travel-umroh/components/admin/Reports.tsx) (`Performa agen`).
- Cleaned Wave 1 screens (`More`, `Agent`, `Jamaah`) of `M5.1` placeholder copy and internal `(M3.3)` labels on `More` while keeping Wave 2 (`TOUR_LEADER`) and Wave 3 (`AGENT.komisi`) scopes isolated.

---

## 3. Reused Components, Domain Models & Permissions

- **Reused UI Components:** `Badge`, `Fields`, `Modal`, `Progress`, `SimulationDate`, `PaymentHistory`, `FinancialDocuments`, `HandoverReceipt`, `OperatorWaLink` / `ReferralSessionNotice`.
- **Reused Domain Functions:** `financialBalance`, `paid`, `outstanding`, `paymentStatus`, `recordPayment`, `verifyPayment`, `convertLead`, `documentPercent`, `validPassport`, `packageForBooking`, `delivered`, `remaining`, `kitReady`, `handoverDocument`, `computeCareerProgress`, `downlinesOf`, `allDescendantsOf`, `maskPhone`, `linkWa`.
- **Permission Changes ([content/admin/roles.ts](file:///C:/workspace/code/kalsara/hasta-travel-umroh/content/admin/roles.ts)):**
  - Added `"payment.submit_proof"` to `actionIds`.
  - `AGENT.actions`: `["lead.create"]`.
  - `PILGRIM.actions`: `["payment.submit_proof", "document.upload"]`.
  - Strictly omitted `"payment.verify"`, `"document.verify"`, `"visa.update"`, and `"booking.create"` from portals.

---

## 4. Storage Version & Migration Decision

- **Decision:** Keep **`CURRENT_DEMO_VERSION = 4`** (`v4`).
- **Justification:** All required fields (`Lead.agentId`, `Lead.referralCode`, `Booking.attribution`, `Payment.reference`, `Payment.verifiedAt`, `Jamaah.documents`, `Jamaah.visa*`, `Room`, `Manasik`, `kitAllocations`, `handovers`, `settings`) already exist in the v4 schema validated by `sameShape` in `lib/admin/persistence.ts`. No storage schema migration or browser state reset is required.

---

## 5. Cross-Role Demonstration & PDF Verification

Executed automatically against a local production build (`next start --port 3102`) in `tests/ht_sc_02b_wave1.spec.ts`:
- **Demo A (Agent Registration):** `AGENT` (`AGT-001`) submitted lead `Siti Fatimah Wave1` -> verified visible on `/portal/agen/leads` (`Lead Baru`, follow-up `4 Okt 2026`) -> switched to `SALES_CS`, saw attributed lead (`Ahmad Hidayat (HASTA-AH01)`), converted lead to booking in `/admin/crm` -> switched back to `AGENT`, refreshed, and verified converted `BK-*` booking & payment status.
- **Demo B (Payment & PDFs):** `PILGRIM` (`JMH-10281`) submitted `Rp 2.000.000` via `Virtual Account` (`VA-W1-9001`) -> confirmed verified paid total did not increase while `Menunggu` -> `FINANCE` verified `VA-W1-9001` in `/admin/pembayaran` -> `PILGRIM` observed updated verified balance and generated Invoice PDF + Kuitansi PDF (`a[download]` inside modal with `blob:` URL). Confirmed `JMH-10288` (`100%` remaining pending) rightly keeps payment confirmation button disabled.
- **Demo C (Documents):** `PILGRIM` (`JMH-10281`) uploaded simulated sample document (`Diunggah`) -> `OPERATIONS` verified uploaded item in `/admin/dokumen`.
- **Demo D (Departure Prep & Equipment PDF):** `OPERATIONS` assigned `JMH-10281` to `Bus 02` in `/admin/transportasi` -> `PILGRIM` (`JMH-10281`) immediately saw `Bus 02`, honest unassigned Tour Leader state, masked NIK/Paspor (`••••0281`), and `JMH-10288` rendered `HandoverReceipt` (`Bukti PDF` -> `Unduh bukti serah terima PDF`).

---

## 6. Validation Commands & Actual Results

All checks ran cleanly **after the final code and test edit**:

| Check | Command | Scope & Notes | Outcome |
| :--- | :--- | :--- | :--- |
| TypeScript | `npm run typecheck` | Full repo (`next typegen && tsc --noEmit`) | **PASS** (0 errors) |
| ESLint | `npm run lint` | Full repo (`eslint`) | **PASS** (0 errors, 0 warnings) |
| Production Build | `npm run build` | All 30 routes compiled (`next/font/google` outside sandbox) | **PASS** |
| Targeted Playwright Suite | `tests/ht_sc_02b_wave1.spec.ts` & `tests/m3_1_gateway.spec.ts` against `next start --port 3102` | 17/17 tests including unit guardrails, negative cases, `?ref=` valid/invalid, Demos A–D, PDFs, `320px`/`390px` horizontal overflow check (`scrollWidth <= innerWidth`), & all 13 gateway/M3.1 checks | **PASS (17/17)** |

*Note:* The full `npm run test:admin` regression suite was intentionally **not** run, per Wave 1 validation scope. One existing assertion on `tests/m3_1_gateway.spec.ts:365` (`"Segera hadir · M5.1"` on `/portal/jamaah/pembayaran`) was updated to assert the implemented `Pembayaran & Invoice` heading and verify `M5.1` placeholder absence.

---

## 7. Visual Evidence (`docs/ht_sc_02b/screenshots/`)

Captured against built `next start` and visually inspected:
- `agent-home.png` (`390x844`) — Agent hero, referral copy bar, quick actions, 4 live KPIs, career progress.
- `agent-leads.png` (`390x844`) — Agent submitted-lead tracker with filter chips and Sales follow-up context.
- `jamaah-beranda.png` (`390x844`) — Pilgrim hero, `H-5` countdown, 4 live KPIs, Manasik agenda, dynamic next actions.
- `jamaah-pembayaran.png` (`390x844`) — Verified vs pending split, Invoice/Statement PDF buttons, `PaymentHistory`.
- `jamaah-dokumen.png` (`390x844`) — Document readiness `88%`, per-doc cards, masked passport & read-only visa panel.
- `jamaah-perjalanan.png` (`390x844`) — Flight/PNR, hotels, room & roommate info, honest unassigned TL, manasik & daily itinerary.
- `jamaah-perlengkapan.png` (`390x844`) — Allocated/received kit items & `Bukti PDF` handover receipt trigger.
- `mobile-320-jamaah-beranda.png` (`320x640`) — Narrow mobile layout without horizontal overflow.
- `desktop-jamaah-pembayaran.png` (`1280x900`) — Centered desktop portal shell presentation.

---

## 8. Remaining Limitations & Deferred Scope

- **Wave 2 (`TOUR_LEADER` M4.2):** Tour Leader routes (`/portal/tour-leader/*`) and real TL assignment/attendance/incident workflows remain outside Wave 1 (`Perjalanan` honestly states Tour Leader is unassigned).
- **Wave 3 (`AGENT` Commissions M3.3 & `OWNER` Matrix):** `/portal/agen/komisi` remains an `M3.3` placeholder, and `OWNER` `agen:write` alignment remains queued for Wave 3.
- **Pilgrim Broadcasts:** `DemoState.broadcasts` currently only holds `{ id, title, recipients, channel, date }`; pilgrim-facing broadcast feed remains deferred until targeted delivery metadata is added in a dedicated migration wave.
- **Public Inquiry Leads:** Per Wave 1 rules, clicking WhatsApp referral consultation links includes `Kode referensi mitra: ...` in the prefilled message without fabricating unconfirmed CRM leads in `DemoState`.

---

## 9. Changed Files & Git Status

### Modified Files
- `app/(public)/kontak/page.tsx`
- `app/(public)/layout.tsx`
- `app/admin/admin.css`
- `app/portal/[[...path]]/page.tsx`
- `components/DetailClient.tsx`
- `components/Footer.tsx`
- `components/KatalogClient.tsx`
- `components/MobileConsultBar.tsx`
- `components/SiteNav.tsx`
- `components/admin/Finance.tsx`
- `components/admin/Reports.tsx`
- `components/home/ClosingCta.tsx`
- `components/home/HajiIntro.tsx`
- `components/home/HomeHero.tsx`
- `components/portal/PortalScreen.tsx`
- `content/admin/roles.ts`
- `lib/admin/model.ts`
- `tests/m3_1_gateway.spec.ts`

### Added Milestone Files
- `components/PublicReferral.tsx`
- `components/portal/AgentPortal.tsx`
- `components/portal/PilgrimPortal.tsx`
- `lib/referral.ts`
- `tests/ht_sc_02b_wave1.spec.ts`
- `docs/ht_sc_02b/screenshots/*` (9 screenshots)
- `HT_SC_02B_WAVE1_IMPLEMENTATION_REPORT.md`

### Preserved Untouched Owner Files
- `HT_REL_01_RELEASE_PREFLIGHT_REPORT.md`
- `HT_SC_02A_SHOWCASE_FEATURE_AUDIT.md`
- `hasta-docs-dan-contoh-pdf.zip`
- `hasta-m2-review.zip`
- `hasta-payment-history-review.zip`
- `new_feature_instruction.md`
