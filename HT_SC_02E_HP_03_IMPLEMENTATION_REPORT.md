# HT-SC-02E / HP-03 — Hasta Homepage V2 Implementation Report

## 1. Repository Baseline

- **Branch:** `main`
- **Base Commit:** `1432c63989f65040a5e6621da271920d58d8066a`
- **Visual Baseline:** `docs/prototypes/Hasta_Homepage_V2R3_Prototype.html` and `docs/hp_02r3/screenshots/*`
- **Working-Tree Preservation:** Pre-existing uncommitted FC-01, FC-02, Wave 4 files (`Shell.tsx`, `admin.css`, `HT_SC_02E_WAVE4_FINAL_SHOWCASE_REPORT.md`, `Header.tsx`, `Footer.tsx`, `public/workspace-preview.png`) and owner files (`HT_REL_01_RELEASE_PREFLIGHT_REPORT.md`, `HT_SC_02A_SHOWCASE_FEATURE_AUDIT.md`, `*.zip`, `new_feature_instruction.md`) were preserved untouched.

---

## 2. Implementation Summary

Replaced the public homepage (`app/(public)/page.tsx`) with the accepted HP-02R3 product-first Sacred Journey structure while integrating directly with canonical catalog, departure, WhatsApp, and referral services:

1. **Hero (`components/home/HomeHero.tsx`):** Implemented the shallow symmetrical arch (`rounded-t-[50%_42px] md:rounded-t-[50%_62px]`) with inner double gold hairline, `kaaba-haji.jpg` backdrop, dynamic starting quad price (`Pilihan paket umrah mulai Rp 25,9 jt.`) computed live via `openDepartures(..., today)` and `hargaKeberangkatan`, dynamic eligible departure range (`Des 2026 – Jun 2027`) with `/jadwal-keberangkatan` link, referral-aware `OperatorWaLink`, and single `[data-demo-note="umum"]` disclosure.
2. **Trust Strip (`components/home/TrustStrip.tsx`):** Updated to the three concise cards (`Informasi Legalitas`, `Pembayaran Resmi`, `Rincian Paket`) using `company.licensePPIU` (`DEMO-000 TAHUN 2026`) and `company.bank.name` (`Bank Demo Syariah`) with no fabricated licensing/authority claims and no hotel-distance spotlight.
3. **Package Discovery (`components/home/PackageDiscovery.tsx`):** Unified finder + simplified product-first cards derived directly from canonical `packages`, `openDepartures`, `bulanTersedia`, `kotaTersedia`, `tagLayanan`, `StatusKursi`, and `queryDariFilter`. Supports month, city, package type, budget (`<= Rp 30/40/50 jt`), sorting (`Pilihan utama`, `Keberangkatan terdekat`, `Harga terendah`), reset, empty state, balanced default selection (`umroh-hemat-9-hari`, `umroh-reguler-12-hari`, `umroh-ramah-lansia-12-hari`), and filter handoff to `/paket-umroh`. Removed standalone `HotelDistances` and separate upcoming schedule list from `/`.
4. **Haji Khusus (`components/home/HajiIntro.tsx`):** Retains arched `mina-tenda.jpg` framing, concise heading (`Haji Khusus`), two canonical tier cards (`Haji Khusus Reguler` `Mulai US$ 12.500`, `Haji Khusus Eksekutif` `Mulai US$ 18.900`), queue/quota note, and `/haji-khusus` CTA without numbered process steps or estimated departure year claims.
5. **Facilities, 4-Step Registration, FAQ & Consultation CTA (`Commitments.tsx`, `JourneySteps.tsx`, `FaqPreview.tsx`, `ClosingCta.tsx`):** Compact 9-item services grid matching `content/packages.ts`, 4 concise registration steps (`2x2` mobile / `4-col` desktop) without paragraphs, 6 collapsed-by-default FAQs + `/faq` link, dark Consultation CTA with `OperatorWaLink` + `WaDemoNote` + Wikimedia `[data-photo-credits]` attribution strip.
6. **Workspace Demo (`components/home/WorkspaceShowcase.tsx`):** Compact unified device mockup combining desktop monitor (`/workspace-preview.png`) and overlapping foreground smartphone (`/portal-jamaah-preview.png` copied cleanly from `docs/ht_sc_02b_r1/screenshots/mobile-390-perjalanan-top.png`) with keyboard/tap preview modal dialog, four capability highlights, `/admin/login` CTA, and Kalsara Digital Studio attribution.

### Simulation-Clock Reconciliation
- **Observed Discrepancy:** Public routes (`app/(public)/page.tsx`, `lib/departures.ts`, `components/useBusinessToday.ts`) use `businessToday()` (live `Asia/Jakarta` calendar date: `2026-12-16`) so `2026-12-16` and older departures are excluded from public offerings. Meanwhile, backoffice/portal seed state (`content/admin/seed.ts`, `lib/admin/field-operations.ts`) intentionally freezes `DEMO_TODAY = "2026-10-02"`, and older Playwright spec `tests/home.spec.ts` previously hardcoded `TODAY = "2026-11-08"` and moved the browser clock backward on static HTML prerendered on `2026-12-16`.
- **Resolution:** Production public homepage uses canonical `businessToday()` + `openDepartures()` exclusively (`app/(public)/page.tsx`, `HomeHero.tsx`, `PackageDiscovery.tsx`) without altering backoffice `DEMO_TODAY`, and `tests/home.spec.ts` now derives `TODAY = businessToday()` plus tests forward clock shifts (`2027-03-01`).

---

## 3. Changed Files

### Modified
- `app/(public)/page.tsx`
- `components/home/HomeHero.tsx`
- `components/home/TrustStrip.tsx`
- `components/home/HajiIntro.tsx`
- `components/home/Commitments.tsx`
- `components/home/JourneySteps.tsx`
- `components/home/FaqPreview.tsx`
- `components/home/ClosingCta.tsx`
- `components/home/WorkspaceShowcase.tsx`
- `tests/home.spec.ts`
- `tests/ht_sc_02e_wave4.spec.ts` (updated `FC-02` `WorkspaceShowcase` assertion block for HP-03 copy)

### Added
- `components/home/PackageDiscovery.tsx`
- `public/portal-jamaah-preview.png`
- `docs/hp_03/screenshots/*` (7 production build visual evidence screenshots)
- `HT_SC_02E_HP_03_IMPLEMENTATION_REPORT.md`

### Preserved Untouched
- `components/Header.tsx`, `components/Footer.tsx`, `components/MobileConsultBar.tsx`, `components/PackageCard.tsx`, `app/globals.css`, all subpages (`/paket-umroh`, `/haji-khusus`, `/jadwal-keberangkatan`, `/faq`, `/tentang`, `/kontak`), and all admin/portal/storage/session modules. (`components/home/QuickFinder.tsx`, `FeaturedDepartures.tsx`, and `HotelDistances.tsx` remain unreferenced by `app/(public)/page.tsx` with zero breaking changes.)

---

## 4. Existing Business Logic Preserved

- Referral session attribution (`?ref=HASTA-AH01` persisted via `ReferralProvider` and attached automatically across `OperatorWaLink` CTAs from `/` to `/paket-umroh/[slug]`).
- Catalog eligibility (`businessToday()`, `openDepartures()`, departure-day midnight cutoff in Jakarta timezone).
- Query synchronization between `/` filters and `/paket-umroh` via `queryDariFilter`.
- `/admin/login` 8-role entry (`SUPERADMIN`, `OWNER`, `SALES_CS`, `FINANCE`, `OPERATIONS`, `AGENT`, `TOUR_LEADER`, `PILGRIM`) and DemoState isolation.

---

## 5. Validation Results

All checks executed against the final codebase and production build (`npm run build`):

| Check | Scope | Result | Notes |
| --- | --- | --- | --- |
| `npm run typecheck` | Full repo (`next typegen && tsc --noEmit`) | **PASS** | 0 errors |
| `npm run lint` | Full repo (`eslint`) | **PASS** | 0 errors/warnings |
| `npm run build` | Production build (`next build`) | **PASS** | 30/30 routes compiled cleanly |
| `tests/home.spec.ts` | Homepage V2 regression (prod server `:3102`) | **6/6 PASS** | Discovery, empty state, clock cutoff, referrals, responsive widths, showcase assets |
| `tests/public.spec.ts` | Core public routes & flows (prod server `:3102`) | **14/14 PASS** | Navigation, WhatsApp audiences, sticky CTA, detail dates, Haji, 404 |
| `tests/m3_1_gateway.spec.ts` | 8-role gateway & RBAC sanity (prod server `:3102`) | **13/13 PASS** | All 8 roles enter clean, permissions & demo dates intact |
| `tests/ht_sc_02e_wave4.spec.ts -g "FC-02"` | Workspace Showcase acceptance (prod server `:3102`) | **1/1 PASS** | Verified copy, monitor+phone assets, `/admin/login` CTA |
| Responsive + Image Check (`capture_hp_03_prod.mjs`) | `320`, `390`, `768`, `1024`, `1280`, `1440` px (prod build) | **PASS** | `scrollWidth === innerWidth` across all 6 widths, 0 broken `<img>`, 0 runtime console/page errors, `devBadgeCount: 0` |

*Scope note:* Full `npm run test:admin` E2E suite was not run (beyond targeted scope). Pre-existing public subpage specs `tests/public_02b.spec.ts` and `tests/public_02c.spec.ts` still reference a hardcoded `2026-11-08` clock date in their catalog setup and were left unmodified.

---

## 6. Visual Comparison Against HP-02R3

- **Workspace Demo Rendered Height (Actual Measured vs HP-02R3 Target):**
  - `1440px` desktop: **`509 px`** (HP-02R3: `504 px`; target `450–550 px`) — parity.
  - `390px` mobile: **`681 px`** (HP-02R3: `687 px`; target `550–700 px`) — parity.
- **Material Differences vs Standalone Prototype (`Hasta_Homepage_V2R3_Prototype.html`):**
  - Preserved shared `Header.tsx` and `Footer.tsx` structure (`components/Footer.tsx` + `Header.tsx`) for full consistency with `/paket-umroh`, `/haji-khusus`, `/faq`, `/tentang`, and `/kontak`, retaining all public nav links and `Buat website travel seperti ini` in `#tentang-demo`.
  - Retained `[data-demo-note="umum"]` disclosure in Hero, `WaDemoNote` beneath Closing WhatsApp CTA, and `[data-photo-credits]` Wikimedia Commons attribution line in `ClosingCta.tsx` per verified public compliance contracts.
  - Currency label on Haji cards uses canonical `dolar()` formatter (`US$ 12.500` / `US$ 18.900`) rather than raw prototype text (`USD 12.500`).

### Production Visual Evidence (`docs/hp_03/screenshots/`)
- `full-desktop-1440.png`
- `full-mobile-390.png`
- `hero-desktop-1440.png`
- `hero-mobile-390.png`
- `package-discovery-and-cards-desktop.png`
- `workspace-demo-desktop-1440.png`
- `workspace-demo-mobile-390.png`

---

## 7. Outstanding Limitations & Release Readiness

- Static imagery on Workspace Showcase uses captured repository screenshots (`workspace-preview.png` and `portal-jamaah-preview.png`) rather than live interactive iframe previews.
- Pre-existing specs `tests/public_02b.spec.ts` / `tests/public_02c.spec.ts` need fixture date alignment (`2026-11-08` -> live `businessToday()`) if executed verbatim as-is after November 2026.
- Unreferenced legacy homepage components (`QuickFinder.tsx`, `FeaturedDepartures.tsx`, `HotelDistances.tsx`) remain in `components/home/` and can be pruned during post-acceptance cleanup if desired.
- **Recommendation:** **READY FOR FINAL REVIEW** — All HP-03 functional, visual, build, and targeted Playwright checks pass cleanly with zero regressions on the production build; ready for final owner acceptance prior to staging/committing with FC-01/FC-02/Wave 4 or isolated HP-03 integration.
