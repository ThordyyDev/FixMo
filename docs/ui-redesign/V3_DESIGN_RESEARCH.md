# FixMo V3 Design Research — "Expressive Atmospheric Bento Utility"

**Version:** 3.0 Research Brief  
**Branch:** `redesign/fixmo-v3` (evolving from V2 "Civic Precision")  
**Target Market:** Barangay Tinago, Cebu City — local home-repair seekers & verified skilled workers  
**Runtime Constraints:** Expo SDK 58, React Native 0.88.1 — 100% Expo Go (Android & iOS) + Expo Web (`react-native-web`) compatible. Pure React Native `Animated`, `PanResponder`, `expo-haptics`, `expo-image-picker`, and pure `View`-based layered atmospheric headers (no Reanimated worklets, no `expo-linear-gradient` / `expo-blur` native-rebuild assumptions or Web fallbacks that break).

---

## 1. Executive Summary: Why V2 → V3?

FixMo V2 ("Civic Precision") solved structural layout overlaps, standardized sheets/modals, and established WCAG AA contrast on a cool `#F4F7FB` canvas. However, user review identified four clear experiential gaps:

1. **Visual Flatness:** Seeker Home and Worker Dashboard stack uniform white cards on a flat light-gray canvas, making primary actions compete visually with secondary metadata.
2. **Static, Repetitive Copy:** Category tiles repeat generic static subtitles rather than surfacing live local supply counts (e.g., `"3 pros nearby"`).
3. **Low Perceived Energy & Motion:** Transitions and touches feel static; screens lack gentle staggered choreography, live dispatch status cues, and spring-weighted tactile feedback.
4. **Limited Profile Ownership:** Users and technicians cannot personalize their presence with an avatar photo (Camera/Gallery upload) or see an at-a-glance bento summary of their activity and credibility.

**FixMo V3 — "Expressive Atmospheric Bento Utility"** bridges civic reliability with 2025–2026 consumer-grade energy: deep atmospheric navy headers that anchor the top of the viewport, floating overlapping search/status bridges, asymmetric bento spotlights with live data, physics-based micro-interactions, and a modern profile hub — while preserving V2's clean grouped lists and zero-regression token contract.

---

## 2. Industry Benchmark Research (2025–2026)

### 2.1 Mobile Bento Grid & Consumer Service Home Screens
*References: Grab, Revolut, Airbnb, Uber*

- **Hero + 2×2 Micro-Grid ("Above-the-Fold" Solution):** Modern super-apps (Grab, Revolut) moved away from uniform icon drawers and long vertical stacks toward a **Hero Spotlight + 2×2 Modular Bento Grid**. Users see 80% of critical context (active job status, AI helper, top categories) without scrolling.
- **Asymmetric Contextual Prompts (Uber / Airbnb):** Mixing a full-width or 2-column primary spotlight (e.g., live booking or AI triage) with compact 1×1 bento cells funnels visual attention to time-sensitive actions first, then secondary discovery.
- **Live Data Inside Tiles (Micro-App Modularization):** Bento compartments act as glanceable mini-widgets rather than static navigation buttons — embedding live counts, availability dots, or progress fills directly inside each tile.
- **Structural Discipline:** Cohesive bento grids rely on **strictly uniform corner radii** (`BorderRadius.xl` / `18px` with `borderCurve: 'continuous'`), consistent gutters (`8px–12px` on mobile), and crisp `1px` hairlines (`Colors.border`) rather than heavy drop shadows.

### 2.2 Atmospheric Headers & Overlapping Bridges
*References: Airbnb, Grab, 2025–2026 Mobile Home Patterns*

- **Layered Atmospheric Depth:** Deep navy/slate headers (`#0B1528` → `#132342` layered `View` bands with subtle translucent radial-style orb `View`s at low opacity `0.08–0.14`) create immediate visual drama and clear separation from the `#F4F7FB` content canvas without relying on fragile CSS/native blur or gradient packages.
- **The Overlapping Bridge Pattern:** Anchoring the primary search bar (Seeker Home) or live dispatch status bar (Worker Dashboard) **straddling the boundary** between the dark atmospheric header and the light bento canvas (via negative top margin `-26px` and `Shadows.elevated` + `1px` `Colors.border`) eliminates the "stacked boxes" look and creates natural Z-axis depth.
- **Typography Contrast on Atmosphere:** Oversized, high-contrast greeting typography (`#FFFFFF` bold + muted cool-ice `#94A3B8` eyebrow/location pill) ensures `> 10:1` legibility on the dark header, while the overlapping white search bar maintains `> 12:1` ink contrast (`#101828` / `#475467`).

### 2.3 Expressive Motion & Tactile Feedback
*References: Material 3 Expressive (`MotionScheme.expressive`), Apple HIG (Playing Haptics & Layout)*

- **Spring Physics Over Linear Durations:** Material 3 Expressive replaced rigid duration-based easing with **spring physics** split into two distinct roles:
  - **Spatial Springs** (position, scale, tab indicator, card press): Light, responsive elasticity with subtle controlled settle (in RN `Animated.spring`: `stiffness: 380–420, damping: 24–28, mass: 0.8`).
  - **Effects Springs / Fades** (opacity, progress fills, color/status transitions): Heavily damped, zero-bounce clarity.
- **Sensory Continuity (Apple HIG):** Tactile feedback (`expo-haptics`) should reinforce physical weight — light selection ticks on tab switches and category taps (`hapticSelection`), medium impact on primary actions or toggles (`hapticLight`), and semantic success/warning bursts on job completion or dispatch acceptance (`hapticSuccess` / `hapticWarning`).
- **Interruptible, Reduced-Motion-Safe Choreography:** Staggered entrances (`40–60ms` step, capped at `<= 280ms` total) give screens kinetic life without delaying interaction, and collapse immediately to static renders when `useReducedMotion()` is enabled.

### 2.4 Gig-Worker Dispatch Dashboards & Modern Profile Hubs
*References: Uber Driver, TaskRabbit (Tasker)*

- **Glanceable Dispatch Status (Uber Driver):** Workers operate outdoors and on the move. A bold atmospheric dispatch header with a live pulsing availability beacon (`PulseBeacon` — emerald when online, slate when offline) and an immediate one-tap availability toggle communicates operational state in `< 1 second`.
- **Actionable Lead Cards with Reduced Cognitive Load (TaskRabbit):** Incoming job leads should surface the **3 decision-critical facts** at a glance — *Category + Issue Title*, *Distance/Barangay Zone + Urgency*, and *Estimated Payout / Client Trust* — paired with thumb-zone primary CTAs rather than cramped micro-buttons.
- **Profile Hub as Command Center:** Modern profile screens elevate user identity with a **Hero Avatar Header** (camera badge overlay for one-tap Camera/Gallery upload + verified tier pill), followed by a **3-Tile Live Stats Bento Strip** (e.g., Completed Jobs, Avg Rating, Active/Saved count with `tabular-nums`), and **clean V2 grouped settings rows** below.

### 2.5 Research Reference URLs

| Topic | Source | URL |
| --- | --- | --- |
| Material 3 Expressive Motion & Spring Physics | Google Material Design 3 | https://m3.material.io/styles/motion/overview |
| Material 3 Motion Physics & Schemes | Material Design 3 / Material Palette | https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHVDvi0OuMPN1jB8O8hzfJ9dFrZGkO3weSder-S_AxvPOsKkLtAX3funz0O9cDv8FA-hnjj6NYsxvClnqtBt5djayBBAHtrd0YzWriRKC3QfZPWYmf4_5N8F9aGsog7U6GLO86OeYLT9E8ZDWfw2aF6 |
| Apple HIG — Playing Haptics | Apple Developer | https://developer.apple.com/design/human-interface-guidelines/playing-haptics |
| Apple HIG — Layout & Hierarchy | Apple Developer | https://developer.apple.com/design/human-interface-guidelines/layout |
| Mobile Bento Grid Patterns (Grab, Revolut, Airbnb, Uber) | Superfiles / Muzli / Midrocket | https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHafYfKlHK5RbH9EKg-7Fzwgnm2Ckb3NY8cWiNIsDki0uEAwv2mhRBOe41Zgw973_uU2TbYKOWa9wwHLoWMxrkbwEmUPYu3OkLnH_Rie4EHoHi6vHuQvkqJnlpnWgOpf51RsgK1fZXCIImMzg== |
| Bento Grid Structural Consistency & Accessibility | Muzli / iCertGlobal | https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFGPR0vlP6y2o8AX2UmDOg45WACFeIo2GlhH39devLEhQuZeADcGTVxrUg9Z9NDUJk6Ca7BJGyk4pz3WT5fO3YETr6LzyCs86NLPPgR-21Vii5j45fWwqijf2wmsw== |
| Atmospheric Header & Overlapping Search Bar | Pixso / Xenotix Labs | https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFDT_l1NvGZY86eR5waidOslC67q9JeM8hZBXE44YETUiX1tOVs57FXCGdz7GuYmgf4zc0bcTDfMhMPLuXU-qGyxjf4eQ1Az4LwgyhacOeHSIo-lIbzjC-tNvyB7J9m6njKjnqfPcvf |
| TaskRabbit Tasker Dispatch & Profile Hub Patterns | TaskRabbit Product Updates | https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHjFW_NT31LGOIDDTzEPJLPYiXgGTVmN1GlTohpMXxvZ3bW1uNAFUqzl1NzwhaiF48MJ36iga4nuWz0dVnmsYXgl4y_XxgBmwrxQh7XxHlszDtAbECOVJlznAteqD_Wmk7y4XS4wArYQzbWS0mIr-4sVA== |
| Expressive Spring Micro-Interactions (2025–2026) | Abin Antony / Wavespace | https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEiO8dthhdIctilIuW1WoeLQOH-Tg66_AMO8XrQvgX2eyEtwTMXXNWm3gTvSxVmNd-lE6-EXFGPKUrnUYfzvlEEzeOMguDFgS_Bkmz_7OPwwz6nMDdt3NxR1mZj_DJQpd2cmp2znovF0KAz_2t6yfLNb1H47Q== |

---

## 3. V2 → V3 Visual & Functional Upgrade Blueprint

### 3.1 Seeker Home (`src/app/(seeker)/index.tsx`)

| Area | V2 ("Civic Precision") | V3 ("Expressive Atmospheric Bento Utility") |
| --- | --- | --- |
| **Top Header** | Flat white header bar with plain greeting + location text. | **Layered `AtmosphericHeader`** (`#0B1528` base + subtle layered cobalt/teal atmospheric orb `View`s, safe-area top inset): Barangay Tinago live location pill (`PulseBeacon` dot + `"Barangay Tinago, Cebu"`), bold white greeting (`"Kumusta, <Name>"`), and compact circular avatar shortcut (40×40) on the right. |
| **Search Entry** | Flat search box sitting inline inside the scroll body. | **Overlapping Floating Search Bridge** (`marginTop: -24`, pure `#FFFFFF`, `BorderRadius.xl`, `Shadows.elevated`, `1px` `Colors.border`) straddling the dark header and `#F4F7FB` canvas. Tapping triggers `ScalePressable` + routes to Search with instant focus. |
| **Primary Spotlight** | Uniform stacked cards for AI Scan and Active Job. | **Asymmetric Bento Spotlight Row:** When an active job exists, show a **full-width Live Active Job Hero Tile** (accent-tinted top rail, live `PulseBeacon`, technician name + ETA/status, quick "Track" CTA) paired below or beside a **high-contrast AI Photo Diagnosis Bento Card** (dark navy/indigo accent tint, camera/sparkle icon well, `"Snap & Diagnose"`). When idle, display an asymmetric 60/40 or full-width AI Scan hero + Quick Rebook / Saved Pros mini-tile. |
| **Service Categories** | 2×2 white cards with repeated generic subtitles (`"Book a pro"`, `"Trusted local pros"`). | **Live-Count 2×2 Category Bento Grid:** Each tile (`ScalePressable`, `borderCurve: 'continuous'`, `12px` gutter) has a distinct soft-tinted icon well (Plumbing = Civic Blue, Electrical = Amber, Carpentry = Warm Slate/Teal, Appliance = Indigo), bold category name, and **dynamic live supply count** (e.g., `"4 pros available"` or `"2 online now"` with `tabular-nums`, gracefully falling back to `"Browse pros"` if zero). |
| **Worker Discovery** | Vertical list or plain cards below fold. | **Top-Rated Pros Horizontal Carousel:** Snapping horizontal `ScrollView` (`showsHorizontalScrollIndicator={false}`, `decelerationRate="fast"`) of compact bento pro cards (`width: clamp(220..256)`): Avatar + Verified badge, Name + Trade, `Ionicons` star rating (`tabular-nums`) + distance (`"120m"`), and one-tap `"View"` / `"Book"` action. Wrapped in `StaggerReveal`. |

---

### 3.2 Worker Dashboard (`src/app/(worker)/index.tsx`)

| Area | V2 ("Civic Precision") | V3 ("Expressive Atmospheric Bento Utility") |
| --- | --- | --- |
| **Dispatch Header** | Flat status card stacked at top of scroll view. | **Atmospheric Dispatch Header (`AtmosphericHeader`)** with live **`PulseBeacon`** (emerald pulsing ring when Online/Available, amber when Busy/Unverified, slate when Offline), bold greeting + trade subtitle, and a tactile **Availability Toggle Pill** (`ScalePressable` + `hapticLight`) right in the header so workers control dispatch state immediately. |
| **KPI Metrics** | Plain text stat row with minimal visual hierarchy. | **Icon-Backed KPI Bento Tiles (3-up or 2×2 overlapping/top grid):** Compact bento tiles (`borderCurve: 'continuous'`, `Shadows.card`, `1px` `Colors.border`) with tinted icon wells and bold `22–24pt` `tabular-nums` values: **Open Leads**, **Active Jobs**, **Completed / Rating** (and Earnings/Jobs Done where available). |
| **Quick Tools & Verification** | Separate plain link rows or static warning banner. | **Quick Tools Bento Row (2-column):** Left tile = **My Services & Rates** (icon well + active service count + chevron); Right tile = **4-Doc Verification Progress Card** featuring **`AnimatedProgressBar`** (`X / 4 Verified`, e.g., Gov ID, Barangay Clearance, NBI/Police Clearance, Skill Cert) that smoothly fills on mount and routes directly to `documents.tsx`. Once 4/4 verified, morphs cleanly into a compact green `"Verified Pro"` badge tile. |
| **Incoming Lead Cards** | Flat uniform request cards with competing metadata. | **Rich Actionable Lead Cards (`StaggerReveal`):** Clean 3-tier hierarchy inside each card — (1) Header row: Category tint pill + relative timestamp (`tabular-nums`) + urgency/status badge; (2) Body: Bold 1-line issue title + 2-line max description + inline location/distance (`"Sitio Sto. Niño • 180m"`); (3) Footer: Seeker avatar + name on left, high-contrast thumb-friendly `"Review & Quote"` / `"Accept"` CTA on right. |

---

### 3.3 Profile Customization (Seeker & Worker `profile.tsx`)

| Area | V2 ("Civic Precision") | V3 ("Expressive Atmospheric Bento Utility") |
| --- | --- | --- |
| **Identity Header** | Plain white card with static initial-only avatar. | **Atmospheric Hero Profile Header:** Deep navy `AtmosphericHeader` housing an `xl` (`84–88px`) **`Avatar`** with a crisp white `3px` ring and a floating **Camera Edit Badge (`32×32` circular cobalt button)** anchored at bottom-right. Tapping opens a clean `FormBottomSheet` / action sheet offering **Take Photo (Camera)**, **Choose from Gallery**, and **Remove Photo** (via `expo-image-picker`, uploading to Supabase Storage via `src/services/profile.ts` with inline upload spinner + `hapticSuccess`). |
| **Activity / Credibility Stats** | Missing or buried inside text rows. | **Live Stats Bento Strip (3-column overlapping bridge):** Straddles the bottom edge of the atmospheric header (`marginTop: -22`). Seeker shows **Total Requests**, **Completed**, **Reviews Given**; Worker shows **Jobs Done**, **Avg Rating (`★ 4.9`)**, **Verification (`4/4`)** — all using `tabular-nums` and `StaggerReveal`. |
| **Settings & Account Actions** | Clean V2 grouped cards. | **Retain & Polish V2 Grouped Settings (`Card variant="grouped"` + `ListItem`):** Keep flat hairline-separated rows (Edit Profile Info, Services/Documents for workers, Notifications, Help & Barangay Support, Sign Out in destructive tone). Zero unnecessary card nesting. |

---

### 3.4 Motion & Responsive Architecture (Expo Go & Web Safe)

All V3 motion primitives must use **pure React Native `Animated`** with `USE_NATIVE_DRIVER = Platform.OS !== 'web'` and respect `useReducedMotion()`:

1. **`ScalePressable`:** Wraps bento tiles, category cards, carousel items, and header pills. Uses `Animated.spring` (`stiffness: 400, damping: 26, mass: 0.75`) to scale to `0.97` on `pressIn` and spring back to `1.0` on `pressOut`, with optional `haptic?: 'selection' | 'light' | 'none'`.
2. **`StaggerReveal`:** Animates children in on mount with `opacity: 0 → 1` and `translateY: 14 → 0` using `delay = Math.min(index * 50, 250)`. Collapses to instant render (`opacity: 1, translateY: 0`) when `useReducedMotion()` is true.
3. **`PulseBeacon`:** Live status indicator (online worker, active job tracking, Barangay Tinago live dot). Renders a solid `8px` core dot + looping `Animated.parallel` outer ring (`scale: 1 → 2.1`, `opacity: 0.55 → 0`, `1600ms`). Static solid dot when `useReducedMotion()` is true.
4. **`AnimatedProgressBar`:** Smooth horizontal progress bar (`height: 8`, `borderRadius: 9999`) for 4-Doc Verification and onboarding completion. Animates width/scaleX via `Animated.timing` (or `Animated.spring`) with `borderCurve: 'continuous'`.
5. **Animated Floating Tab Bar (`(seeker)/_layout.tsx` & `(worker)/_layout.tsx`):** Preserve V2's `useFloatingTabClearance()` geometry (`62px` bar height + `24px` FAB overhang on Seeker), enhanced with a spring-animated active pill/icon bounce (`ScalePressable` + `hapticSelection`) and crisp active/inactive contrast on pure white floating chrome.
6. **Multi-Viewport Responsive Matrix:** Every V3 screen must pass visual & layout QA across three exact viewports without horizontal overflow, clipped buttons, or cramped 2-column bento text:
   - **Compact Android (`360×640`):** Tighter horizontal padding fallback or `minWidth: 0` + `flexShrink: 1` on all bento card text; 2×2 category titles use `numberOfLines={1}` + `adjustsFontSizeToFit` (`minimumFontScale={0.85}`); horizontal carousel card width capped at `Math.min(240, width - 64)`.
   - **Standard iOS (`390×844`):** Reference design viewport; 16px screen gutter, 12px bento gutter, full above-the-fold visibility of Header + Overlapping Search + Primary Spotlight + top of 2×2 Grid.
   - **Large Android (`412×915`):** Generous breathing room; max content width guard (`maxWidth: 640`, centered) on Expo Web desktop viewports so bento tiles never stretch awkwardly across wide browser windows.

---

## 4. Anti-Slop Guardrails (What NOT to Do in V3)

To ensure V3 feels like a flagship 2026 utility product rather than AI-generated UI clutter, every engineer and reviewer must enforce these hard guardrails:

1. **No Card-in-Card Nesting:** Never place a bordered/shadowed card inside another bordered/shadowed card. Inside a bento tile, use clean typography, soft icon wells, or a single `Divider` — never nested gray boxes.
2. **No Fragile Gradients or Native Blurs That Break on Web/Expo Go:** Do **not** install or rely on `expo-blur` or CSS-only `backdrop-filter` tricks that render inconsistently across Android Expo Go and Web. Build atmospheric headers exclusively with layered React Native `View`s (`#0B1528` base + positioned translucent rounded `View` accents with `pointerEvents="none"` and `overflow: 'hidden'`).
3. **No Noisy Decorative Badges or Emoji Soup:** Never use raw Unicode emojis (`🔧`, `⚡`, `★`, `🔥`) in UI chrome — use `Ionicons` exclusively. Limit each bento card to **at most 1 status pill** so badges retain semantic urgency.
4. **No Repetitive Static Filler Copy:** Ban generic placeholder subtitles like `"Trusted local pros"` repeated across all 4 categories. Every secondary line in a bento tile must convey real state (live count, verification progress, distance, or clear 2–3 word trade scope).
5. **No Oversized Animations That Block Input:** Never use `> 300ms` entrance delays or bouncing springs on text/opacity. Users must be able to tap any button immediately during a `StaggerReveal`.
6. **No Protected-File Regressions:** Never alter `AuthScreen.tsx`, `src/app/auth/*`, `src/app/_layout.tsx`, `src/app/(admin)/verifications.tsx`, `AuthContext.tsx`, or `supabase/migrations/*`. Keep all V2 `Colors`, `Spacing`, `Typography`, and component default props 100% backward-compatible.
