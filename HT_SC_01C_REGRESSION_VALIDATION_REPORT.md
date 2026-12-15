# HT-SC-01C — Controlled Regression Validation & Readiness Report

> **Gate Outcome:** PASS / READY FOR HT-SC-01D  
> **Milestone:** HT-SC-01C (Controlled Regression Validation & Readiness Gate)  
> **Branch:** `feature/hasta-finance-inventory`  
> **Baseline Commit:** `589355c252826be215ee737e980f5f6a3ec86b86` (`feat(M3.2): Agent Career Foundation — hierarchy, attribution, career progression, portal`)

---

## 1. Executive Summary

Controlled regression validation of the HT-SC-01B + HT-SC-01B-R1 demo entry implementation (`/admin/login`) is complete.

- **Scope Integrity:** Tracked modifications and milestone-owned untracked additions remain strictly confined to `DemoGateway` presentation/interaction, page-local CSS Module styling, login metadata, targeted test updates, visual evidence, and milestone reports. Zero changes were made to domain logic, role permissions, session issuance/validation, routes, persona registries, seed data, storage schemas, global styles, public pages, dashboards/portals, or `package.json` dependencies.
- **Validation Executed:** `npm run typecheck` (0 errors), `npm run lint` (0 errors), `npm run build` (exit code 0, 30 routes), `tests/m3_1_gateway.spec.ts` (**13/13 passed**), the directly affected admin entry/shell test in `tests/admin.spec.ts` (**1/1 passed**), and the directly affected public-to-gateway entry tests in `tests/public.spec.ts` (**2/2 passed**).
- **Documentation Correction:** Updated `HT_SC_01B_IMPLEMENTATION_REPORT.md` Section 13 to remove the stale `USR-4` visible reference, accurately documenting the fixed-persona display as `Zainal Abidin` and `Owner / Direktur`.
- **Gate Verdict:** **PASS / READY FOR HT-SC-01D**, with transparent disclosure of unexecuted test specs outside the controlled validation budget.

---

## 2. Repository and Baseline Verification

- **Current Branch:** `feature/hasta-finance-inventory` (verified via `git rev-parse --abbrev-ref HEAD`).
- **HEAD Commit:** `589355c252826be215ee737e980f5f6a3ec86b86` (verified via `git rev-parse HEAD`).
- **Reviewed Baseline Artifacts:**
  - `HT_SC_01B_IMPLEMENTATION_REPORT.md`
  - `HT_SC_01B_R1_REFINEMENT_REPORT.md`
  - `docs/prototypes/Hasta_Demo_Login_Prototype_V1.html` (unmodified frozen reference)
  - `docs/ht_sc_01b/screenshots/` (`desktop-default.png`, `desktop-portal.png`, `mobile-320.png`, `mobile-default.png`, `mobile-jamaah.png`)
- **Pre-existing Owner Files Preserved Untouched:**
  - `hasta-docs-dan-contoh-pdf.zip`
  - `hasta-m2-review.zip`
  - `hasta-payment-history-review.zip`
  - `new_feature_instruction.md`

---

## 3. Scope Integrity Audit

Inspected full `git diff` across all 6 modified tracked files and verified all untracked entries:

| Area | Allowed? | Verified State |
|---|---|---|
| `components/admin/DemoGateway.tsx` | Yes | Only demo entry UI/interaction changed; preserves `roles`, `bookingFor`, `packageForBooking`, `enterDemo`, `DEMO_STORAGE_KEY`, `decodeDemo`, `encodeDemo`, `createSeed`, and `<Confirm>` |
| `components/admin/DemoGateway.module.css` | Yes | Page-local CSS Module scoped to `.gateway`; zero global selectors |
| `app/admin/login/page.tsx` | Yes | 1-line `metadata.title` update (`"Pilih Akses Demo"` → `"Masuk ke Hasta"`); server-side `getSession()` / `redirect(homeFor(session.role))` logic unchanged |
| `tests/helpers/session.ts` | Yes | Updated `enterAs()` to match new single-form UI |
| `tests/m3_1_gateway.spec.ts` | Yes | Updated gateway assertions + HT-SC-01B / HT-SC-01B-R1 coverage |
| `tests/admin.spec.ts` | Yes | 1-line heading assertion update (`"Pilih Akses Demo"` → `"Masuk ke Hasta"`) |
| `tests/public.spec.ts` | Yes | 1-line heading assertion update (`"Pilih Akses Demo"` → `"Masuk ke Hasta"`) |
| Domain logic, permissions, auth, routes, personas, seed, schema | **No edits** | Confirmed untouched in `git status` / `git diff` |
| Global CSS (`app/globals.css`, `app/admin/admin.css`), public site, dashboards, portals, dependencies | **No edits** | Confirmed untouched in `git status` / `git diff` |

---

## 4. Shared Helper Consumer Inventory

Inspected `tests/helpers/session.ts` (`enterAs(page, role = "SUPERADMIN", persona?)`).  
New behavior: visits `/admin/login?switch=1`, waits for `.gateway[data-ready=true]`, selects `Tim kantor` or `Portal` based on `roles[role].shell`, selects `role` in `Masuk sebagai`, selects `persona` in `Akun demo` if provided, clicks `Masuk ke dashboard` or `Masuk ke portal`, and asserts URL ends with `roles[role].home`.

All test consumers across `tests/`:

| Test File | `enterAs()` Call Sites | Compatibility Status in HT-SC-01C |
|---|---|---|
| `tests/m3_1_gateway.spec.ts` | 15 call sites (all 8 roles, `PILGRIM` `"JMH-10283"`, `AGENT` `"AGT-002"`, `TOUR_LEADER`, `FINANCE`, `SALES_CS`, `OWNER`, `OPERATIONS`, `SUPERADMIN`) | **Verified by execution** (13/13 passed) |
| `tests/admin.spec.ts` | Lines 57, 76 (`SUPERADMIN`) | **Verified by execution** at line 76 (`login protection...` test passed); line 57 helper used by tests 4–6 not run |
| `tests/m3_2_agents.spec.ts` | Lines 158 (`SUPERADMIN`), 196 (`AGENT`, `"AGT-001"`) | Signature/selector compatible by inspection; equivalent `AGENT` + persona call verified in `m3_1_gateway.spec.ts`; file itself **not executed** |
| `tests/costing.spec.ts` | Line 111 (`enterAs(page)`) | Compatible by inspection (`SUPERADMIN` verified in `m3_1_gateway.spec.ts` & `admin.spec.ts`); file **not executed** |
| `tests/invoice_layout.spec.ts` | Line 84 (`enterAs(page)`) | Compatible by inspection; file **not executed** |
| `tests/m1_1.spec.ts` | Line 68 (`enterAs(page)`) | Compatible by inspection; file **not executed** |
| `tests/m1_2.spec.ts` | Line 66 (`enterAs(page)`) | Compatible by inspection; file **not executed** |
| `tests/m2.spec.ts` | Lines 116, 161 (`enterAs(page)`) | Compatible by inspection; file **not executed** |
| `tests/payment_history.spec.ts` | Line 89 (`enterAs(page)`) | Compatible by inspection; file **not executed** |
| `tests/public.spec.ts` | Navigates to `/admin/login` via mobile menu (`Coba workspace demo`) and checks `Workspace demo` `href="/admin/login"` | **Verified by execution** (2/2 entry tests passed) |

---

## 5. Legacy Selector Audit

Searched `app/`, `components/`, `lib/`, `content/`, and `tests/` for legacy gateway identifiers (`Pilih Akses Demo`, `gateway-card`, `gateway-enter`, `gateway-story`, `gateway-panel`, `gateway-persona`, `gateway-group`, `gateway-grid`, `Lanjutkan sebagai`, `Masuk sebagai `):

- **`tests/` directory:** **0** remaining legacy selectors or assumptions. No old role-specific CTA buttons, old `Akses <role>` form selectors, or `"Pilih Akses Demo"` heading assertions remain.
- **`app/admin/admin.css` (lines 192–337):** Retains legacy `.gateway-*` CSS rules for the removed card layout; harmless dead CSS intentionally left untouched to respect scope guardrails and avoid unintended admin stylesheet changes.
- **`components/admin/System.tsx` (line 26):** Informational notice inside `/admin/users` still mentions `"pada halaman Pilih Akses Demo"` in copy text. Not a test selector and out of scope for HT-SC-01B/C; recorded here as a non-blocking informational observation for future cleanup if desired.

---

## 6. Functional Regression Matrix

| Area | Check | Verification Basis | Outcome |
|---|---|---|---|
| **Entry lifecycle** | Fresh entry defaults to `OWNER` (`Tim kantor` + `Owner / Direktur`) | Executed in `tests/m3_1_gateway.spec.ts` (tests 4–5) | **Pass** |
| **Entry lifecycle** | Authenticated entry redirects to existing role home; `?switch=1` allows role switching; current role/persona preselected | Source inspection (`app/admin/login/page.tsx`, `DemoGateway.tsx`) + executed (`tests/m3_1_gateway.spec.ts` tests 8, 11) | **Pass** |
| **Entry lifecycle** | Logout clears session cookies and returns to `/admin/login` | Executed in `tests/m3_1_gateway.spec.ts` (test 7) | **Pass** |
| **Role coverage** | All 8 roles (`SUPERADMIN`, `OWNER`, `SALES_CS`, `FINANCE`, `OPERATIONS`, `AGENT`, `TOUR_LEADER`, `PILGRIM`) retain homes, personas, and session semantics | Executed in `tests/m3_1_gateway.spec.ts` (tests 1, 4, 6, 12, 13) | **Pass** |
| **Persona compatibility** | Office personas, Agent (10), Jamaah (51), Tour Leader (fixed when 1 / selectable when >1), cross-category/stale resets, and `FormData` `USR-*` / `AGT-*` / `JMH-*` submission | Source inspection (`DemoGateway.tsx`) + executed (`tests/m3_1_gateway.spec.ts` tests 5, 10) | **Pass** |
| **Demo state** | Opening `/admin/login`, switching category/role/persona preserves `localStorage`; switching roles preserves mutations; reset `Batal` preserves data; reset `Ya, lanjutkan` restores seed and keeps active role | Source inspection (`DemoGateway.tsx`) + executed (`tests/m3_1_gateway.spec.ts` tests 8, 9, 11) | **Pass** |
| **Presentation integrity** | D01 synchronized selection (`rgb(237, 242, 233)` vs `rgb(255, 255, 255)`), D02 simplified copy, D03 hidden `USR-*` / preserved `AGT-*` & `JMH-*`, responsive `320`–`1440` px | Executed in `tests/m3_1_gateway.spec.ts` (test 5) + inherited HT-SC-01B-R1 screenshots | **Pass** |

---

## 7. Validation Commands and Actual Outcomes

All commands below were executed during HT-SC-01C against the current repository state (after the documentation correction in `HT_SC_01B_IMPLEMENTATION_REPORT.md`):

| Command | Scope | Actual Outcome |
|---|---|---|
| `npm run typecheck` | `next typegen && tsc --noEmit` | **Passed** (0 errors) |
| `npm run lint` | `eslint` | **Passed** (0 errors) |
| `npm run build` | Production `next build` (Turbopack + TypeScript + 30 static/dynamic routes; run outside sandbox for `next/font/google`) | **Passed** (exit code 0) |
| `npx playwright test tests/m3_1_gateway.spec.ts` | All 13 gateway/role/session/migration/HT-SC-01B tests against `next start --port 3100` | **13 passed (29.9s)** |
| `npx playwright test tests/admin.spec.ts -g "login protection, every sidebar route, public routes and responsive shell"` | Admin auth redirect, zero email/password fields, `"Masuk ke Hasta"` heading, `enterAs(SUPERADMIN)`, all 33 admin sidebar routes, mobile drawer & public status codes | **1 passed (11.2s)** |
| `npx playwright test tests/public.spec.ts -g "mobile menu: every destination\|desktop and tablet navigation keep branding"` | Public mobile menu gateway link → `"Masuk ke Hasta"`, desktop header `Workspace demo` `href="/admin/login"` | **2 passed (3.0s)** |

*(Full `npm run test:admin` was intentionally not executed per Section 7 validation budget.)*

---

## 8. Inherited Versus Newly Executed Evidence

- **Newly Executed in HT-SC-01C:**
  - Full scope & diff integrity audit (`git diff`, `git status`, `Select-String` legacy selector and `enterAs` audits).
  - `npm run typecheck`, `npm run lint`, and `npm run build`.
  - `tests/m3_1_gateway.spec.ts` (13/13), targeted `tests/admin.spec.ts` (1/1), and targeted `tests/public.spec.ts` (2/2) executed fresh against the compiled production build (`next start --port 3100`).
- **Inherited from HT-SC-01B-R1 (Presentation Unchanged Since Capture):**
  - Five visual screenshots in `docs/ht_sc_01b/screenshots/` (`desktop-default.png`, `desktop-portal.png`, `mobile-320.png`, `mobile-default.png`, `mobile-jamaah.png`) and the `getComputedStyle` D01 immediate-frame diagnostic; no code or CSS files changed during HT-SC-01C.

---

## 9. Documentation Correction

Updated `HT_SC_01B_IMPLEMENTATION_REPORT.md` (Section 13, line 184):
- **Before:** ``Right panel defaults to `Tim kantor` + `Owner / Direktur` (`Zainal Abidin · USR-4`) and `Masuk ke dashboard`.``
- **After:** ``Right panel defaults to `Tim kantor` + `Owner / Direktur` (visible fixed-persona summary: `Zainal Abidin` and `Owner / Direktur`) and `Masuk ke dashboard`.``

---

## 10. Remaining Unverified Behavior

- **Unexecuted Playwright Specs:** `tests/costing.spec.ts`, `tests/home.spec.ts`, `tests/invoice_layout.spec.ts`, `tests/m1_1.spec.ts`, `tests/m1_2.spec.ts`, `tests/m1_2b.spec.ts`, `tests/m2.spec.ts`, `tests/m3_2_agents.spec.ts`, `tests/payment_history.spec.ts`, `tests/public_02b.spec.ts`, `tests/public_02c.spec.ts`, tests 1–2 & 4–6 in `tests/admin.spec.ts`, and remaining tests in `tests/public.spec.ts` were not run per HT-SC-01C validation budget.
- **Note on Risk:** All specs that log into `/admin/login` share `tests/helpers/session.ts` (`enterAs`), which is verified across all 8 roles and selectable personas (`AGENT`, `PILGRIM`) in `tests/m3_1_gateway.spec.ts` and `tests/admin.spec.ts`.

---

## 11. Risks and Blockers

- **Blocking Regressions:** None discovered.
- **Non-Blocking Observations:**
  - `components/admin/System.tsx:26` still contains `"Pilih Akses Demo"` in `/admin/users` informational copy (out of scope).
  - `app/admin/admin.css:192–337` retains unused legacy `.gateway-*` CSS selectors (harmless, out of scope).
  - Pre-Merge Full Suite: Running the full `npm run test:admin` suite remains recommended before final branch merge if required by project CI policy.

---

## 12. Explicit Recommended Staging Allowlist

Do **not** run `git add .`. Stage only milestone-owned files explicitly during HT-SC-01D:

- **Tracked Modified Files:**
  - `app/admin/login/page.tsx`
  - `components/admin/DemoGateway.tsx`
  - `tests/helpers/session.ts`
  - `tests/m3_1_gateway.spec.ts`
  - `tests/admin.spec.ts`
  - `tests/public.spec.ts`
- **New CSS Module:**
  - `components/admin/DemoGateway.module.css`
- **Visual Evidence:**
  - `docs/ht_sc_01b/screenshots/desktop-default.png`
  - `docs/ht_sc_01b/screenshots/desktop-portal.png`
  - `docs/ht_sc_01b/screenshots/mobile-320.png`
  - `docs/ht_sc_01b/screenshots/mobile-default.png`
  - `docs/ht_sc_01b/screenshots/mobile-jamaah.png`
- **Milestone Reports:**
  - `HT_SC_01B_IMPLEMENTATION_REPORT.md`
  - `HT_SC_01B_R1_REFINEMENT_REPORT.md`
  - `HT_SC_01C_REGRESSION_VALIDATION_REPORT.md`
- **Frozen Prototype Reference (include if tracked in repo history per HT-SC-01D owner decision):**
  - `docs/prototypes/Hasta_Demo_Login_Prototype_V1.html`
- **Explicitly Excluded Pre-Existing Owner Files (Keep Untouched / Unstaged):**
  - `hasta-docs-dan-contoh-pdf.zip`
  - `hasta-m2-review.zip`
  - `hasta-payment-history-review.zip`
  - `new_feature_instruction.md`

---

## 13. Final Git Status

```text
Branch: feature/hasta-finance-inventory
HEAD:   589355c252826be215ee737e980f5f6a3ec86b86

Modified (unstaged):
  app/admin/login/page.tsx
  components/admin/DemoGateway.tsx
  tests/admin.spec.ts
  tests/helpers/session.ts
  tests/m3_1_gateway.spec.ts
  tests/public.spec.ts

Untracked:
  HT_SC_01B_IMPLEMENTATION_REPORT.md
  HT_SC_01B_R1_REFINEMENT_REPORT.md
  HT_SC_01C_REGRESSION_VALIDATION_REPORT.md
  components/admin/DemoGateway.module.css
  docs/ht_sc_01b/
  docs/prototypes/
  hasta-docs-dan-contoh-pdf.zip
  hasta-m2-review.zip
  hasta-payment-history-review.zip
  new_feature_instruction.md
```

---

## 14. HT-SC-01D Readiness Recommendation

**HT-SC-01C — PASS / READY FOR HT-SC-01D.**  
All scope, helper-compatibility, regression, build, typecheck, lint, and documentation gates are satisfied. The candidate change set is ready for owner final acceptance and explicit allowlist integration in HT-SC-01D.
