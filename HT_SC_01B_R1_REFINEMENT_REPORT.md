# HT-SC-01B-R1 — Targeted Visual & Interaction Refinement Report

> **Status:** IMPLEMENTED  
> **Baseline Milestone:** HT-SC-01B (`589355c252826be215ee737e980f5f6a3ec86b86`)  
> **Branch:** `feature/hasta-finance-inventory`  
> **Scope:** Targeted refinement of D01, D02, and D03 only

---

## 1. Executive Summary

Three targeted visual and copy refinements (D01–D03) were investigated, corrected, and re-verified on `/admin/login` without altering the approved HT-SC-01A/01B split-screen desktop or form-first mobile composition, role/persona registries, routing, or demo state persistence.

---

## 2. Actual Root Cause Analysis

### D01 — Access Selection State Consistency
- **Observed Symptom:** In the initial `desktop-portal.png` screenshot captured immediately after clicking `Portal`, `Tim kantor` still displayed a green-tinted background (`#edf2e9`) while `Portal` showed a white background (`#fff`) alongside its active border ring and selected radio dot.
- **Root Cause Verified via Chromium `getComputedStyle` Diagnostics:**
  1. `.typeCard` in [DemoGateway.module.css](file:///C:/workspace/code/kalsara/hasta-travel-umroh/components/admin/DemoGateway.module.css) had `transition: border-color 0.15s ease, background-color 0.15s ease`, whereas `box-shadow: inset 0 0 0 1px #48745a` and `.radioDot::after` had **no** transition.
  2. When `Portal` was clicked and captured immediately on the next frame (`IMMEDIATE` probe), `box-shadow` and `.radioDot` snapped instantaneously to `Portal`, while `background-color` and `border-color` were still at `t = 0ms` of the `150ms` CSS transition (`Tim kantor`: `bg: rgb(237, 242, 233)`, `border: rgb(72, 116, 90)`, `shadow: none`; `Portal`: `bg: rgb(255, 255, 255)`, `border: rgb(216, 222, 213)`, `shadow: rgb(72, 116, 90) 0px 0px 0px 1px inset`), whereas after `300ms` both settled cleanly.
  3. Additionally, `.typeCard:hover` had no `:not([aria-pressed="true"])` guard and `.typeCard` lacked an explicit React-driven selected class paired with `aria-pressed`.

### D02 — Demo Disclaimer Simplification
- **Root Cause:** The `<p className={styles.note}>` text below the primary CTA duplicated demo-environment and non-production-auth wording already covered by the top `Lingkungan demo` badge and footer `Akses demo · bukan autentikasi produksi`.

### D03 — Internal Identifier Presentation
- **Root Cause:** `DemoGateway.tsx` appended `${resolvedPersona.id}` (`USR-4`, `USR-1`, etc.) to `fixedDetail` for staff roles and `USR-6` to `tourLeader` metadata (`Tour Leader · ${u.id}`), exposing internal `USR-*` user identifiers on fixed-persona summaries.

---

## 3. Files Changed

| File | Purpose |
|---|---|
| `components/admin/DemoGateway.module.css` | Removed split `background-color` / `border-color` transition on `.typeCard`; added explicit `.typeCardSelected` + `[aria-pressed="true"]` selected rules and `:hover:not([aria-pressed="true"])` / `:active:not([aria-pressed="true"])` neutral guards |
| `components/admin/DemoGateway.tsx` | Applied `.typeCardSelected` from `category` state; simplified CTA disclaimer to `"Data simulasi. Tidak memerlukan email atau kata sandi."`; removed `USR-*` internal IDs from visible fixed-persona summaries (and from selectable `tourLeader` labels if multiple exist) while preserving `effectivePersonaId` in `<input type="hidden" name="persona" />` and keeping `AGT-*` / `JMH-*` business codes |
| `tests/m3_1_gateway.spec.ts` | Added explicit assertions for D01 (immediate computed `backgroundColor`, `borderColor`, `boxShadow`, `aria-pressed`, hover neutrality, keyboard `Enter`/`Space` focus & switching), D02 (exact badge, note, footer copy), D03 (hidden `USR-4`/`USR-6`, retained `AGT-001`/`JMH-10288`), and 8 responsive widths |
| `docs/ht_sc_01b/screenshots/*` | Regenerated all 5 screenshots (`desktop-default.png`, `desktop-portal.png`, `mobile-320.png`, `mobile-default.png`, `mobile-jamaah.png`) |
| `HT_SC_01B_IMPLEMENTATION_REPORT.md` | Updated to reflect the post-R1 implementation and test results |
| `HT_SC_01B_R1_REFINEMENT_REPORT.md` | This refinement report |

---

## 4. Correction Summary

1. **D01 — Access Selection State Consistency:**
   - Removed the mismatched `150ms` transition on `.typeCard` so background (`#edf2e9` vs `#fff`), border (`#48745a` vs `#d8ded5`), inset box-shadow, and radio indicator (`aria-pressed`) update atomically in the exact same frame—matching `Hasta_Demo_Login_Prototype_V1.html`.
   - Synchronized visual class (`.typeCardSelected`) and `aria-pressed` directly from React `category` state (`"admin" | "portal"`).
   - Scoped hover (`:hover:not([aria-pressed="true"])`) and active (`:active:not([aria-pressed="true"])`) styles so unselected cards keep `#fff` background and `none` box-shadow under pointer interaction while preserving `:focus-visible` (`3px solid #648d73`).
2. **D02 — Demo Disclaimer Simplification:**
   - Top badge: `"Lingkungan demo"`
   - Below primary CTA (with `Info` icon): `"Data simulasi. Tidak memerlukan email atau kata sandi."`
   - Footer: `"Akses demo · bukan autentikasi produksi"`
3. **D03 — Internal Identifier Presentation:**
   - Staff fixed-persona detail renders `roleDef.label` (e.g., `Owner / Direktur`) without `· USR-4`.
   - Tour Leader fixed-persona detail renders `"Tour Leader"` without `· USR-6`.
   - Persona name, role label, and avatar initials remain displayed; hidden form submission `<input type="hidden" name="persona" value={effectivePersonaId} />` and session cookies continue carrying `USR-*` IDs unchanged.
   - `AGENT` (`AGT-001`..`AGT-010`) and `PILGRIM` (`JMH-10281`+) selectors continue displaying their business reference codes.

---

## 5. Validation Results & Verification Boundary

### Verified Behavior (Post-Final-Edit)
| Check | Scope & Outcome |
|---|---|
| `npm run typecheck` | **Passed** (0 errors) |
| `npm run lint` | **Passed** (0 errors) |
| `npm run build` | **Passed** (exit code 0, executed with network access for `next/font/google`; run after all app/CSS edits and before final test-only assertion adjustment) |
| `npx playwright test tests/m3_1_gateway.spec.ts` | **13/13 passed (30.0s)** against `next start --port 3100` |
| D01 computed-style & keyboard checks | Verified immediate post-click `rgb(237, 242, 233)` / `rgb(72, 116, 90)` on active card and `rgb(255, 255, 255)` / `rgb(216, 222, 213)` on inactive card across `Tim kantor` → `Portal`, `Portal` → `Tim kantor`, hover on unselected card, and keyboard `Enter` / `Space` focus switching |
| D02 & D03 assertions | Verified exact 3-part copy, absence of `USR-4` / `USR-6` in fixed-persona summaries, preservation of `Zainal Abidin` / `Owner / Direktur` / `Ust. Harun Rasyid` / `AGT-001` / `JMH-10288`, and all 8 role logins |
| Responsive layout assertions | Verified zero horizontal overflow (`scrollWidth <= innerWidth`), brand visibility (`<= 760px` hidden, `> 760px` visible), and `>= 44px` CTA touch targets across `320`, `360`, `390`, `430`, `768`, `1024`, `1280`, and `1440` px |
| Updated visual screenshots | Visually inspected all 5 regenerated screenshots in `docs/ht_sc_01b/screenshots/`: [desktop-default.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/desktop-default.png), [desktop-portal.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/desktop-portal.png), [mobile-320.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/mobile-320.png), [mobile-default.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/mobile-default.png), [mobile-jamaah.png](file:///C:/workspace/code/kalsara/hasta-travel-umroh/docs/ht_sc_01b/screenshots/mobile-jamaah.png) |

### Unverified Behavior
- Full Playwright regression suite across unrelated specs (`tests/admin.spec.ts`, `tests/public.spec.ts`, `tests/m3_2_agents.spec.ts`, etc.) was intentionally **not** executed per the scope guardrail ("Do not run the full browser/E2E suite or install new browser automation tooling").

---

## 6. Remaining Limitations

- Full-suite E2E coverage beyond `tests/m3_1_gateway.spec.ts` remains pending for HT-SC-01C.
- Saved screenshots cover `1440×900`, `390×844`, and `320×568`; intermediate widths (`360`, `430`, `768`, `1024`, `1280` px) were verified via automated DOM layout/overflow/visibility assertions rather than separate screenshot files.

---

## 7. Git Diff Summary

```text
 app/admin/login/page.tsx         |   2 +-
 components/admin/DemoGateway.tsx | 394 ++++++++++++++++++++++++++++++++-------
 tests/admin.spec.ts              |   2 +-
 tests/helpers/session.ts         |  13 +-
 tests/m3_1_gateway.spec.ts       | 119 +++++++++++-
 tests/public.spec.ts             |   2 +-
 6 files changed, 452 insertions(+), 80 deletions(-)
```

Untracked additions for this milestone:
- `components/admin/DemoGateway.module.css`
- `docs/ht_sc_01b/screenshots/*.png`
- `HT_SC_01B_IMPLEMENTATION_REPORT.md`
- `HT_SC_01B_R1_REFINEMENT_REPORT.md`

*(Pre-existing untracked files in the working tree remain untouched.)*

---

## 8. Readiness for HT-SC-01C

**Ready for HT-SC-01C (Owner Visual Acceptance & Full Regression Verification).**  
All three findings (D01, D02, D03) are resolved and verified visually and programmatically. Recommended next step upon owner go-ahead: run `npm run test:admin` in HT-SC-01C and proceed with final acceptance/staging.
