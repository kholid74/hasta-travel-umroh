# HT-SC-01B — Implementation Report: Hasta Demo Entry Experience

> **Status:** IMPLEMENTED  
> **Milestone:** HT-SC-01B (Controlled Implementation)  
> **Branch:** `feature/hasta-finance-inventory`  
> **Baseline Commit:** `589355c252826be215ee737e980f5f6a3ec86b86` (`feat(M3.2): Agent Career Foundation — hierarchy, attribution, career progression, portal`)

---

## 1. Executive Summary

The Hasta demo entry route (`/admin/login`) has been transformed from an eight-card role catalog (`Pilih Akses Demo`) into the approved application entry experience (`Masuk ke Hasta`), aligned with the frozen visual and interaction reference `docs/prototypes/Hasta_Demo_Login_Prototype_V1.html` (HT-SC-01A).

All eight existing roles, live `localStorage` persona registries, server-action session issuance (`enterDemo`), destination route mappings (`/admin/dashboard`, `/portal/agen`, `/portal/tour-leader`, `/portal/jamaah`), and explicit reset confirmation behavior have been preserved without altering business domain logic, storage schemas, global design tokens, or authorization rules.

### Verification Boundary
- **Implemented functionality:** Split-screen desktop composition (42% / 58%) and form-first mobile composition (`<= 760px`), official `/logo-mark.png` identity lockup, two-category access toggle (`Tim kantor` / `Portal`), role selector (`Masuk sebagai`) with contextual role descriptions, live persona resolution (fixed cards for staff/single tour leader; native `<select>` for `AGENT` and `PILGRIM`), single contextual primary CTA (`Masuk ke dashboard` / `Masuk ke portal`), inline `Panduan demo` disclosure, `← Kembali ke Website` navigation, and confirmed `Reset data demo`.
- **Verified behavior:** `npm run typecheck` (0 errors), `npm run lint` (0 errors), `npm run build` (production build succeeded), `npx playwright test tests/m3_1_gateway.spec.ts` (13/13 passed, including all 8 role logins, role-to-persona compatibility, agent & jamaah selectors, reset cancel/confirm, website return link, and responsive assertions across `320`, `360`, `390`, `430`, `768`, `1024`, `1280`, and `1440` px), plus visual screenshot inspection at `1440×900`, `390×844`, and `320×568`.
- **Unverified behavior:** Other Playwright specs outside `tests/m3_1_gateway.spec.ts` (such as `tests/admin.spec.ts`, `tests/public.spec.ts`, `tests/m3_2_agents.spec.ts`, etc.) were not executed per Section 13 scope boundaries ("Do not run a full browser/E2E regression suite").

---

## 2. Baseline Commit and Repository State

- **Git Branch:** `feature/hasta-finance-inventory` (up to date with `origin/feature/hasta-finance-inventory`).
- **Baseline Commit:** `589355c252826be215ee737e980f5f6a3ec86b86` (`feat(M3.2): Agent Career Foundation — hierarchy, attribution, career progression, portal`).
- **Pre-existing Untracked Files Preserved Untouched:**
  - `docs/prototypes/Hasta_Demo_Login_Prototype_V1.html` (frozen design reference; located at `docs/prototypes/Hasta_Demo_Login_Prototype_V1.html` rather than `docs/design/prototypes/Hasta_Demo_Login_Prototype_V1.html`)
  - `hasta-docs-dan-contoh-pdf.zip`
  - `hasta-m2-review.zip`
  - `hasta-payment-history-review.zip`
  - `new_feature_instruction.md`
- **Baseline Checks Recorded Before Editing:**
  - `npm run typecheck`: passed (0 errors)
  - `npm run lint`: passed (0 errors)

---

## 3. Actual Entry Route

- **Route:** `/admin/login` (`app/admin/login/page.tsx`)
- **Supporting Redirects & Session Guard:**
  - `app/admin/page.tsx` redirects unauthenticated requests to `/admin/login` and authenticated requests to `homeFor(session.role)`.
  - `app/admin/login/page.tsx` redirects authenticated sessions to `homeFor(session.role)` unless `?switch=1` is present.
  - `lib/admin/auth.ts` (`requireSession`) redirects unauthenticated requests to `/admin/login`.
  - `app/admin/actions.ts` (`logout`) clears session cookies and redirects to `/admin/login`.
- **Page Metadata Updated:** `title` changed from `"Pilih Akses Demo"` to `"Masuk ke Hasta"` in `app/admin/login/page.tsx`.

---

## 4. Files Changed

| File | Status | Purpose |
|---|---|---|
| `components/admin/DemoGateway.tsx` | Modified | Replaced 8-card grid with approved single-form entry experience (`Tim kantor` / `Portal`, role & persona selectors, contextual CTA, inline `Panduan demo`, disclaimer, footer & `Confirm` reset modal) |
| `components/admin/DemoGateway.module.css` | Created | Page-local scoped CSS tokens and responsive rules for `.gateway` without altering `app/globals.css` or `app/admin/admin.css` |
| `app/admin/login/page.tsx` | Modified | Updated page metadata title to `"Masuk ke Hasta"` |
| `tests/helpers/session.ts` | Modified | Updated shared `enterAs()` helper to interact with the new `Jenis akses` toggle, `Masuk sebagai` select, `Akun demo` select, and contextual CTA |
| `tests/m3_1_gateway.spec.ts` | Modified | Updated gateway heading/entry assertions and added `HT-SC-01B` test covering access switching, persona compatibility, guide, website link, and 8 responsive widths |
| `tests/admin.spec.ts` | Modified | Updated 1 heading assertion (`"Pilih Akses Demo"` → `"Masuk ke Hasta"`) |
| `tests/public.spec.ts` | Modified | Updated 1 heading assertion (`"Pilih Akses Demo"` → `"Masuk ke Hasta"`) |
| `docs/ht_sc_01b/screenshots/*` | Created | Visual evidence screenshots (`desktop-default.png`, `desktop-portal.png`, `mobile-default.png`, `mobile-jamaah.png`, `mobile-320.png`) |
| `HT_SC_01B_IMPLEMENTATION_REPORT.md` | Created | This HT-SC-01B implementation report |

---

## 5. Implementation Summary

1. **Page-Local Design Tokens & Styling (`components/admin/DemoGateway.module.css`):**
   - Scoped all styling under `.gateway` CSS Module classes (`DemoGateway.module.css`), leaving global tokens in `app/globals.css` and workspace styles in `app/admin/admin.css` untouched.
   - Used higher-specificity selectors (`.gateway .brandCopy h2`, `.gateway .formCard h1`, `.gateway select.select`) so `.admin-app` base rules in `app/admin/admin.css` cannot override the entry form's custom dropdown chevron, typography, or focus rings.
2. **Entry Hierarchy (`components/admin/DemoGateway.tsx`):**
   - Left desktop identity panel (`<aside aria-label="Identitas Hasta">`) with forest-green gradient (`#13291e` → `#1d392a`), subtle gold concentric arch & geometric pattern SVG (`aria-hidden="true"`), official `/logo-mark.png` + `hasta` (`--font-instrument`) / `TRAVEL & UMRAH` (`--font-manrope`) lockup, editorial copy, and Kalsara Studio 2026 credit.
   - Right application entry area on warm ivory (`#faf9f4`) with `Lingkungan demo` badge, mobile logo lockup (`<= 760px`), `<h1>Masuk ke Hasta</h1>`, supporting intro, active-session/storage/reset notices (when present), `Jenis akses` radio-style toggle cards (synchronized `aria-pressed` and `.typeCardSelected` state without split transitions), `Masuk sebagai` select + contextual `roleDef.description`, `Akun demo` fixed card (persona name + role label, without internal `USR-*` IDs) or `<select>` (preserving `AGT-*` and `JMH-*` business codes), single primary CTA (`Masuk ke dashboard` / `Masuk ke portal`), concise disclaimer (`Data simulasi. Tidak memerlukan email atau kata sandi.`), `← Kembali ke Website` + `Panduan demo` toggle, and footer (`Akses demo · bukan autentikasi produksi` + `Reset data demo`).
3. **Interactive Guide & Reset Safety:**
   - `Panduan demo` toggles an inline collapsible guide (`#gateway-demo-guide`) without adding a new route, and directs office users to the existing `Panduan Admin` module (`/admin/panduan`) inside the workspace.
   - `Reset data demo` reuses the existing `<Confirm>` dialog (`components/admin/ui.tsx`) requiring explicit confirmation (`Ya, lanjutkan` vs `Batal`), explaining that simulated browser demo data is reset while keeping the active role untouched.

---

## 6. Approved Prototype Alignment

| Prototype Element (`Hasta_Demo_Login_Prototype_V1.html`) | HT-SC-01B Implementation | Notes |
|---|---|---|
| Split grid `minmax(0, .84fr) minmax(0, 1.16fr)` (42% / 58%) | Implemented identically in `DemoGateway.module.css` | Desktop `> 760px` |
| Forest green brand panel + concentric arch & diamond pattern | Implemented with muted gold `#c6a76a` / `#d5b778` | Decorative SVG marked `aria-hidden="true"` |
| Temporary inline SVG logo in prototype | **Replaced** with official `/logo-mark.png` + `hasta / TRAVEL & UMRAH` | Uses Next `<Image>` and `--font-instrument` / `--font-manrope` |
| Heading `Masuk ke Hasta` + `Jenis akses` (`Tim kantor` / `Portal`) | Implemented | Defaults to `Tim kantor` + `Owner / Direktur` on fresh entry |
| Hardcoded illustrative `roles` object & simulated `#result` banner | **Replaced** with `content/admin/roles.ts`, `localStorage` state, and `enterDemo` Server Action | No simulated success alert remains |
| Prototype `Lihat website Hasta ↗` external URL | Uses internal `<Link href="/">← Kembali ke Website</Link>` | Preserves existing showcase return navigation |
| Prototype `"Prototipe visual · bukan login produksi"` footer | Updated to `"Akses demo · bukan autentikasi produksi"` | Production demo copy |

---

## 7. Actual Role and Persona Mapping

All eight roles from `content/admin/roles.ts` are preserved with their exact internal IDs, descriptions, destination homes, and `localStorage`-backed persona resolution:

| Category (`Jenis akses`) | Role ID | Display Label (`Masuk sebagai`) | Persona Mode | Source & Seed Default | Destination Route |
|---|---|---|---|---|---|
| `Tim kantor` (`admin`) | `SUPERADMIN` | Superadmin | Fixed card | `state.users` (`USR-1` · Ahmad) | `/admin/dashboard` |
| `Tim kantor` (`admin`) | `OWNER` | Owner / Direktur *(default)* | Fixed card | `state.users` (`USR-4` · Zainal Abidin) | `/admin/dashboard` |
| `Tim kantor` (`admin`) | `SALES_CS` | Sales & Customer Service | Fixed card | `state.users` (`USR-2` · Rina Amelia) | `/admin/dashboard` |
| `Tim kantor` (`admin`) | `FINANCE` | Finance | Fixed card | `state.users` (`USR-3` · Fajar Hidayat) | `/admin/dashboard` |
| `Tim kantor` (`admin`) | `OPERATIONS` | Operasional | Fixed card | `state.users` (`USR-5` · Wulan Sari) | `/admin/dashboard` |
| `Portal` (`portal`) | `AGENT` | Agen / Mitra | Selectable `<select>` | `state.agents` (10 agents; default `AGT-001` · Ahmad Hidayat) | `/portal/agen` |
| `Portal` (`portal`) | `TOUR_LEADER` | Tour Leader | Fixed card if 1 active; `<select>` if >1 | `state.users` where `roleId === "TOUR_LEADER"` and `active` (`USR-6` · Ust. Harun Rasyid) | `/portal/tour-leader` |
| `Portal` (`portal`) | `PILGRIM` | Jamaah | Selectable `<select>` | `state.jamaah` with active `bookingFor()` (51 jamaah; default `JMH-10288` · Nur Aisyah) | `/portal/jamaah` |

- **Fresh Entry Default:** `Tim kantor` + `OWNER` (`Owner / Direktur`), `USR-4` (`Zainal Abidin`).
- **Role-Switching Entry (`?switch=1`):** Preselects the active `current.role` and `current.personaId` while displaying a subtle status notice (`Saat ini Anda masuk sebagai ...`).
- **Category & Compatibility Guard:** Switching categories remembers the last selected role per category (`savedRoleByCategory`), resets `selectedPersona` to a valid option for the chosen role, and validates `effectivePersonaId` against `roleOptions` so stale or cross-category selections cannot be submitted.

---

## 8. Demo State and Routing Compatibility

- **Session Issuance:** Form submission invokes the existing `enterDemo` Server Action (`app/admin/actions.ts`), passing `role` and `persona` (`FormData`) to `createSession(role, persona)` (`lib/admin/auth.ts`) and redirecting via `roles[role].home`.
- **Shared Demo State:** `DemoGateway` reads `localStorage.getItem(DEMO_STORAGE_KEY)` via `decodeDemo` only after mount (`useEffect`), falling back to `createSeed()` when empty or unreadable (with a non-destructive warning banner).
- **Non-Destructive Navigation:** Opening `/admin/login`, switching categories, changing roles, or changing personas never writes to or resets `DEMO_STORAGE_KEY`.
- **Explicit Reset:** `Reset data demo` opens `<Confirm>` (`Batal` leaves `localStorage` unchanged; `Ya, lanjutkan` writes `encodeDemo(createSeed())` and displays a confirmation status message without changing the current role).

---

## 9. Desktop and Mobile Implementation Details

- **Desktop (`> 760px`):**
  - Full-height (`min-height: 100svh`) split layout (`0.84fr` / `1.16fr`) with sticky-height identity panel and centered `440px` form container.
  - Visual evidence:
    - [desktop-default.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/desktop-default.png) (1440×900 — Tim kantor + Owner / Direktur)
    - [desktop-portal.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/desktop-portal.png) (1440×900 — Portal + Agen / Mitra persona selector)
- **Mobile (`<= 760px`, plus narrow adjustments `<= 360px`):**
  - Removes `.brand` completely (`display: none`) and renders `.mobileLogo` directly above `Masuk ke Hasta`, pairing `/logo-mark.png` inside a rounded dark forest-green emblem badge (`40×48px`) with the forest-green `hasta / TRAVEL & UMRAH` wordmark so the light logo mark maintains crisp contrast on warm ivory `#faf9f4`.
  - Single-column full-width layout, `min-height: 44px`+ touch targets on all buttons, selects, and footer/utility links, natural vertical scrolling on short screens, and `overflow-x: clip` + `min-width: 0` + `overflow-wrap: anywhere` to prevent horizontal overflow down to `320px`.
  - Visual evidence:
    - [mobile-default.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/mobile-default.png) (390×844 — Mobile default view)
    - [mobile-jamaah.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/mobile-jamaah.png) (390×844 — Mobile Portal + Jamaah persona selection)
    - [mobile-320.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/mobile-320.png) (320×568 — Narrow viewport verification)

---

## 10. Validation Commands and Actual Results

| Command | Scope | Result | Timing Relative to Final Edit |
|---|---|---|---|
| `npm run typecheck` | `next typegen && tsc --noEmit` across whole repo | **Passed** (0 errors) | After final edit |
| `npm run lint` | `eslint` across whole repo | **Passed** (0 errors) | After final edit |
| `npm run build` | Production `next build` (Turbopack + TS + 30 static/dynamic routes) | **Passed** (exit code 0; executed with network access so `next/font/google` could fetch `Instrument Serif` & `Manrope`) | After final app/CSS edit; before 1-line test selector fix in `tests/m3_1_gateway.spec.ts` |
| `npx playwright test tests/m3_1_gateway.spec.ts` | 13 tests (unit + E2E against `next start --port 3100`) | **13 passed (30.0s)** | After final edit |
| Playwright screenshot capture (`capture.mjs`) | 5 screenshots (`1440×900`, `390×844`, `320×568`) against `next start --port 3100` | **Captured & visually inspected** | After final edit |

### Targeted Coverage Verified in `tests/m3_1_gateway.spec.ts`
- All 8 roles (`SUPERADMIN`, `OWNER`, `SALES_CS`, `FINANCE`, `OPERATIONS`, `AGENT`, `TOUR_LEADER`, `PILGRIM`) sign in without credentials and land on their mapped home routes.
- Fresh `/admin/login` defaults to `Tim kantor` (`aria-pressed="true"`), `OWNER`, `Masuk ke dashboard`, with zero email/password inputs.
- Category switching updates role options (`5` office vs `3` portal) and CTA label (`Masuk ke dashboard` vs `Masuk ke portal`).
- `AGENT` selector displays 10 agents and updates `#gateway-persona-meta`; `PILGRIM` selector displays 51 active-booking jamaah and updates `#gateway-persona-meta`; `TOUR_LEADER` displays fixed card `Ust. Harun Rasyid`.
- Role switching preserves `localStorage` business mutations and records the acting persona.
- Reset confirmation cancels cleanly without altering `localStorage`, and confirms cleanly back to `createSeed()` while preserving the current role.
- `Panduan demo` toggle expands/collapses; `← Kembali ke Website` navigates to `/`.
- Responsive checks pass at `320`, `360`, `390`, `430`, `768`, `1024`, `1280`, and `1440` px (`scrollWidth <= innerWidth`, brand panel hidden `<= 760` and visible `> 760`, CTA height `>= 44px`).

---

## 11. Known Limitations or Deviations

- **Prototype Location:** The request referenced `docs/design/prototypes/Hasta_Demo_Login_Prototype_V1.html`; the actual file in the workspace is at `docs/prototypes/Hasta_Demo_Login_Prototype_V1.html`. It was left unmodified.
- **Mobile Logo Crest:** On mobile (`<= 760px`), `/logo-mark.png` has an off-white `H` glyph designed for dark surfaces, so it is placed inside a compact `40×48px` rounded forest-green badge next to the forest-green wordmark to preserve contrast on warm ivory `#faf9f4`.
- **Unrelated Specs Not Run:** Full E2E suite (`npm run test:admin`) was not run per Section 13 scope constraints; however, the shared helper (`tests/helpers/session.ts`) and the gateway heading checks in `tests/admin.spec.ts` and `tests/public.spec.ts` were updated to stay compatible.

---

## 12. Remaining Risks

- **External E2E Specs:** `tests/admin.spec.ts`, `tests/public.spec.ts`, `tests/costing.spec.ts`, `tests/m3_2_agents.spec.ts`, and other specs that call `enterAs()` were not executed in this milestone; they rely on `tests/helpers/session.ts` (which passed all 13 tests in `tests/m3_1_gateway.spec.ts`), so running the full suite should be part of HT-SC-01C or pre-merge CI.
- **Offline Font Fallback:** In offline sandboxed `next dev` runs, `next/font/google` logs warnings and falls back to system fonts (`Georgia` / `sans-serif`). Production builds with network access (`npm run build`) bundle `Instrument Serif` and `Manrope` as configured in `app/layout.tsx`.

---

## 13. Manual Visual Review Instructions

1. Start the app (`npm run dev` or `npm run build && npm run start`).
2. Open `/admin/login` in a fresh browser window (or clear cookies) at desktop (`1440×900` and `1280×800`) and verify:
   - Left forest-green brand panel renders with `/logo-mark.png`, `hasta / TRAVEL & UMRAH`, gold arch/geometric ornament, and `Manajemen travel umroh & haji.`
   - Right panel defaults to `Tim kantor` + `Owner / Direktur` (visible fixed-persona summary: `Zainal Abidin` and `Owner / Direktur`) and `Masuk ke dashboard`.
3. Switch `Jenis akses` to `Portal`, inspect `Agen / Mitra` (10 options), `Tour Leader` (fixed card `Ust. Harun Rasyid`), and `Jamaah` (51 options), and verify CTA updates to `Masuk ke portal`.
4. Test `Panduan demo` expand/collapse, `← Kembali ke Website`, and `Reset data demo` (`Batal` vs `Ya, lanjutkan`).
5. Inspect mobile viewports (`320px`, `360px`, `390px`, `430px`) and tablet (`768px`, `1024px`) via browser DevTools for touch targets, select dropdown behavior, and zero horizontal scroll.

---

## 14. Git Status and Diff Summary

```text
On branch feature/hasta-finance-inventory
Changes not staged for commit:
  modified:   app/admin/login/page.tsx
  modified:   components/admin/DemoGateway.tsx
  modified:   tests/admin.spec.ts
  modified:   tests/helpers/session.ts
  modified:   tests/m3_1_gateway.spec.ts
  modified:   tests/public.spec.ts

Untracked files:
  HT_SC_01B_IMPLEMENTATION_REPORT.md
  HT_SC_01B_R1_REFINEMENT_REPORT.md
  components/admin/DemoGateway.module.css
  docs/ht_sc_01b/
  docs/prototypes/          (pre-existing)
  hasta-docs-dan-contoh-pdf.zip (pre-existing)
  hasta-m2-review.zip           (pre-existing)
  hasta-payment-history-review.zip (pre-existing)
  new_feature_instruction.md    (pre-existing)
```

`git diff --stat` (tracked files):
```text
 app/admin/login/page.tsx         |   2 +-
 components/admin/DemoGateway.tsx | 394 ++++++++++++++++++++++++++++++++-------
 tests/admin.spec.ts              |   2 +-
 tests/helpers/session.ts         |  13 +-
 tests/m3_1_gateway.spec.ts       | 119 +++++++++++-
 tests/public.spec.ts             |   2 +-
 6 files changed, 452 insertions(+), 80 deletions(-)
```

---

## 15. HT-SC-01C Readiness Recommendation

**Ready for HT-SC-01C (Owner Visual Acceptance & Full Regression Verification).**  
Recommended next steps in HT-SC-01C:
1. Owner visual review of the 5 captured screenshots in `docs/ht_sc_01b/screenshots/` and live `/admin/login` interactions (including the mobile logo crest treatment).
2. Run the full Playwright regression suite (`npm run test:admin`) to verify `tests/admin.spec.ts`, `tests/public.spec.ts`, `tests/m3_2_agents.spec.ts`, and all remaining specs end-to-end before staging/commit.
