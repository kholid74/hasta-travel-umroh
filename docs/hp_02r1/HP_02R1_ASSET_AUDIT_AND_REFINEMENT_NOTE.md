# HP-02R1 — Original Asset Inventory & Visual Refinement Report

## 1. Status & Scope Boundary

- **Target Deliverable:** Isolated visual prototype [`docs/prototypes/Hasta_Homepage_V2R1_Prototype.html`](../prototypes/Hasta_Homepage_V2R1_Prototype.html).
- **Production Integrity:** No production routes (`app/`, `components/`, `content/`, `lib/`), business logic, backoffice/portal behaviors, dependencies, or pre-existing FC-01 / FC-02 working-tree changes were modified. No commits, pushes, or deployments were executed.
- **Reference Baseline Check:** `Hasta_Homepage_V2_Prototype.html` is not committed in the repository (`docs/prototypes/` contained only frozen `Hasta_Demo_Login_Prototype_V1.html`), so V1/V2 specifications and active homepage modules (`app/(public)/page.tsx`, `app/globals.css`, `components/home/*`, `content/packages.ts`, `content/hotels.ts`, `content/haji.ts`) were audited directly from source.

---

## 2. Original Asset Inventory (Verified Resolutions)

All travel photography, brand assets, and application screenshots used in `Hasta_Homepage_V2R1_Prototype.html` come directly from original high-resolution repository files with **zero upscaling** and **zero full-page screenshots cropped into travel photography**.

### A. Brand & Design System Assets

| File | Resolution / Format | Size | Usage in HP-02R1 |
| --- | --- | --- | --- |
| `public/logo-lockup.png` | `636x263` PNG | `168.9 KB` | Sticky Header, Mobile Drawer, Footer brand identity |
| `public/logo-mark.png` | `173x263` PNG | `59.3 KB` | Available icon mark in repo (retained untouched) |
| Design Tokens & Typography | `#113126`, `#18392d`, `#f4efe4`, `#e3b35a`, `#f6f1e6`, `#fdfaf3`, `#eadfc6`, `#1d6b4f`, `Instrument Serif` + `Manrope` | — | Applied natively from `app/globals.css`, including `.motif-bintang-*` geometric patterns and `.bingkai-lengkung` arch framing |

### B. Original Travel Photography (`public/foto/`)

| File | Native Resolution | File Size | Orientation | Assigned Section in HP-02R1 |
| --- | --- | --- | --- | --- |
| `public/foto/kaaba-haji.jpg` | `2400x1679` | `949.3 KB` | Landscape (`1.43:1`) | Hero backdrop (`object-position: center 42%` / `45%` desktop) |
| `public/foto/kaaba-dekat.jpg` | `1600x1200` | `329.2 KB` | Landscape (`4:3`) | Package Card 1 (`Umroh Ramah Lansia 12 Hari`) |
| `public/foto/masjidil-haram.jpg` | `1920x1439` | `402.6 KB` | Landscape (`4:3`) | Package Card 2 (`Umroh Hemat 9 Hari`) |
| `public/foto/nabawi-payung.jpg` | `1600x1200` | `244.3 KB` | Landscape (`4:3`) | Package Card 3 (`Umroh Premium 12 Hari`) |
| `public/foto/nabawi-kubah-hijau.jpg` | `2000x1333` | `175.4 KB` | Landscape (`3:2`) | Package Card 4 (`Umroh Plus Turki 14 Hari` filtered view) |
| `public/foto/mina-tenda.jpg` | `1800x1200` | `257.4 KB` | Landscape (`3:2`) | Section 5 (`Haji Khusus` arched `.bingkai-lengkung` frame) |
| `public/foto/nabawi-jendela-bintang.jpg` | `1200x1766` | `151.7 KB` | Portrait (`0.68:1`) | Section 9 (`Consultation CTA` dark forest `.bingkai-lengkung` frame) |
| `public/foto/masjid-nabawi.jpg` | `1280x1907` | `379.2 KB` | Portrait (`0.67:1`) | Verified original asset available for vertical secondary slots (unused to avoid visual crowding) |
| `public/foto/abraj-al-bait.jpg` | `960x1708` | `273.1 KB` | Portrait (`9:16`) | Verified original asset available in repo (vertical Makkah landmark) |

### C. Actual Hasta Workspace & Portal Screenshots (Section 10 Showcase)

| File | Native Resolution | File Size | Usage in HP-02R1 |
| --- | --- | --- | --- |
| `public/workspace-preview.png` | `1440x900` | `154.7 KB` | Desktop Backoffice anchor (`Ringkasan Eksekutif Owner` without global `+ Tambah`) |
| `docs/ht_sc_02b_r1/screenshots/mobile-390-perjalanan-top.png` | `390x844` | `57.8 KB` | Mobile Portal Jamaah (`Jadwal & Penerbangan` Saudia SV 817 & distance hotels) |
| `docs/ht_sc_02d/screenshots/agent-komisi.png` | `390x844` | `67.2 KB` | Mobile Portal Agen (`Komisi & Pencairan` reconciled totals; selected over `agent-beranda.png` to avoid showing `http://localhost:3111` sample URL) |

---

## 3. Missing Photography Requirements (Not Substituted)

Inspection of `public/foto/` confirms only **9 exterior/architectural photography assets** exist. Rather than fabricating or substituting unrelated images, the following photography gaps should be fulfilled prior to production photography rollout:

1. **Human-Centered Manasik & Pembimbing Ibadah Photo (Section 6 / Section 7):**
   - *Gap:* No photograph showing muthawwif / pembimbing manasik guiding jamaah (especially elderly families / kursi roda assistance) during pre-departure briefing or Tanah Suci accompaniment.
   - *Required composition:* Horizontal (`>=1600px` wide, `4:3` or `16:10`), warm natural daylight, Indonesian jamaah and tour leader / pembimbing in respectful editorial framing (low visual noise for calm trust).
2. **Authentic Umrah Plus Destination Photography (Filtered Package Cards):**
   - *Gap:* `Umroh Plus Turki`, `Umroh Plus Dubai`, and `Umroh Plus Kairo` currently lack destination-specific exterior landmarks (`nabawi-kubah-hijau.jpg` was used honestly with an explicit Masjid Nabawi caption rather than mislabeling Makkah/Madinah as Istanbul).
   - *Required composition:* Landscape (`>=1600px` wide, `16:10` safe crop) verified licensed images of historic Istanbul mosques / Cappadocia, Dubai landmarks, and Cairo mosques if Umrah Plus cards are promoted on the homepage.
3. **Authorized Hotel Exterior / Lobby Context Shots (Optional Package Detail Enrichment):**
   - *Gap:* Currently no verified hotel photography exists in `public/foto/`. Until genuine licensed hotel exterior photos are procured, cards retain honest Makkah/Madinah sacred-landmark exteriors combined with clear meter-distance boxes.

---

## 4. Visual Refinement Highlights (V1 Identity + V2 Product Hierarchy)

1. **Hero (`1440px` & `390px`):** Combines `kaaba-haji.jpg` (`2400x1679`) with V1's dark forest arched niche (`.bingkai-lengkung`), gold geometric ornament, desktop side callout card, and tightened mobile photo-to-card transition without wasted blank space.
2. **Integrated Package Discovery + Package Cards:** Removes the large standalone `HotelDistances` comparison section while embedding crisp **Makkah & Madinah hotel distance boxes** (`120 m`, `100 m`, `1.500 m`, etc.) directly inside each package card, paired with an interactive Quick Finder (`Bulan`, `Kota`, `Karakter paket` + category chips) and compact `Jadwal keberangkatan terdekat` strip.
3. **Distinct Section Visual Rhythm:** Alternates dark forest hero (`#113126`) → sand trust strip (`#eadfc6`) → light ivory discovery (`#f6f1e6 motif-bintang-terang`) → sand arched Haji Khusus (`#eadfc6`) → crisp 3x2 border card Facilities (`#f6f1e6`) → 5-column horizontal Registration Steps (`#eadfc6 motif-bintang-terang`) → split FAQ (`#f6f1e6`) → dark Consultation CTA (`#113126 motif-bintang-gelap`) → elevated Workspace Showcase card (`#fdfaf3` gold-topped accent) → deep green Footer (`#18392d`).
4. **Workspace Demo Showcase:** Displays three verified product surfaces (`Dashboard Owner` desktop + `Portal Jamaah` mobile + `Portal Agen` mobile) in clean flat-framed layouts with readable typography at both `1440px` and `390px`, explicitly badged *"Untuk Pengelola Travel · Bukan Pendaftaran Jamaah"* to keep B2B discovery distinct from public jamaah registration.

---

## 5. Responsive & Visual Verification Log

Verified directly via headless Chromium (`tests` runtime with `@playwright/test` over local static repo server):

| Viewport Width | Scroll Width vs Inner Width | Broken Images (`naturalWidth === 0`) | Result |
| --- | --- | --- | --- |
| `320px` (`320x844`) | `320 === 320` (no overflow) | `0 / 13` broken | PASS |
| `390px` (`390x844`) | `390 === 390` (no overflow) | `0 / 13` broken | PASS |
| `768px` (`768x844`) | `768 === 768` (no overflow) | `0 / 13` broken | PASS |
| `1280px` (`1280x900`) | `1280 === 1280` (no overflow) | `0 / 13` broken | PASS |
| `1440px` (`1440x900`) | `1440 === 1440` (no overflow) | `0 / 13` broken | PASS |

### Captured Visual Evidence (`docs/hp_02r1/screenshots/`)

- `full-desktop-1440.png`
- `full-mobile-390.png`
- `hero-desktop-1440.png`
- `hero-mobile-390.png`
- `package-discovery-desktop.png`
- `package-cards-desktop.png`
- `haji-khusus-desktop.png`
- `workspace-demo-desktop.png`
- `workspace-demo-mobile-390.png`
