# FixMo V3.5 — UI/UX Enhancement Research & Design Specification

**Branch:** `redesign/fixmo-v3`  
**Scope:** Four targeted, high-impact enhancements building additively on FixMo V3 (`V3_DESIGN_SYSTEM.md`)  
**Runtime Constraints:** Expo SDK 58 · React Native 0.88.1 · Pure RN `Animated` + `PanResponder` + `USE_NATIVE_DRIVER` (100% Expo Go Android/iOS + Web compatible; zero extra native dependencies).

---

## Executive Summary

FixMo V3 established a strong atmospheric bento foundation. V3.5 sharpens product clarity, spatial utility, and first-impression polish across four targeted upgrades:

1. **Dual-Persona Visual Identity:** Separate **Seeker ("Warm Civic Marketplace")** and **Worker ("Field Dispatch Console")** so switching roles feels like entering two purpose-built apps under one trusted FixMo brand.
2. **3-Detent Draggable Map Bottom Sheet:** Upgrade Request Details into a Grab / MoveIt / Uber-style interactive map experience where swiping the sheet down reveals **85%+ of the live map**, and swiping up expands full job details.
3. **Full Auth & Role Selection Redesign:** Eliminate empty voids across Welcome, Login, Sign Up, and Role Selection with layered atmospheric heroes, curved headers over elevated form cards, and live role-identity previews.
4. **Clear Local Terminology:** Replace subscription-sounding `"Pro"` labels (`Verified Pro`, `New Pro`, `Tinago Pros`) with clear, trustworthy local terms (`Verified Worker`, `New Worker`, `Top-Rated Workers`).

---

## 1. Industry Reference Patterns

### 1.1 Dual-Persona Mobile Apps (Consumer vs. Provider)
Multi-sided service marketplaces deliberately fork their design tokens to shift users from **Experiential Exploration** (consumer) to **Operational Execution** (provider), preventing mode-confusion errors and matching physical usage environments:

- **Uber vs. Uber Driver:** Rider uses crisp light neutrals and spacious cards for calm browsing; Driver shifts to high-contrast dark surfaces, bold tabular numerals, and glanceable action docks optimized for bright daylight glare and night shifts.
  - Reference: [Uber Base Design System & Field Operations Patterns](https://www.uber.com/blog/design/) · [Superdesign — Dual-Persona Design Systems](https://superdesign.dev)
- **Grab vs. GrabDriver:** Grab Super App wraps consumer discovery in bright, friendly surfaces; GrabDriver pivots to utilitarian dark-chrome operational headers, high-visibility emerald/amber dispatch states, and full-width bottom-zone accept controls.
  - Reference: [Grab Engineering & Design Blog](https://engineering.grab.com/) · [UX Collective — Designing for Drivers in Field Operations](https://uxdesign.cc)
- **Airbnb Guest vs. Host:** Guest emphasizes editorial whitespace, rounded friendly pills, and inspiration; Host tightens geometry, surfaces operational metrics (Today, Earnings, Inbox), and prioritizes rapid triage over browsing.
  - Reference: [Airbnb Design Language System (DLS)](https://airbnb.design/)

### 1.2 Interactive Draggable Map Bottom Sheets
Location-first apps resolve the conflict between map exploration and dense job metadata using **non-modal, undimmed, multi-detent standard bottom sheets**:

- **Apple HIG — Sheets & Detents:** Defines resizable non-modal sheets (`largestUndimmedDetentIdentifier`) with `.medium` (~50%) and `.large` (~85–95%) detents plus a visible top grabber (`prefersGrabberVisible`) that supports both drag and tap-to-cycle for VoiceOver accessibility.
  - Reference: [Apple HIG — Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) · [Create with Swift — Sheet Detents](https://www.createwithswift.com/)
- **Material Design 3 — Standard Bottom Sheets:** Standard bottom sheets coexist with the live map with **no dark scrim**, allowing uninterrupted map pan/zoom at collapsed and mid detents, paired with a centered drag handle (`48×48dp` minimum touch target).
  - Reference: [Material Design 3 — Bottom Sheets](https://m3.material.io/components/bottom-sheets/overview)
- **Uber / Grab / Google Maps Gesture Physics:** Velocity-aware fling snapping (a quick flick advances to the next detent even if dragged <50% of the distance), strict nested-scroll handoff (scroll content inside sheet first; drag sheet when `scrollOffset <= 0`), and camera padding so active pins/routes remain visible above the sheet.
  - Reference: [Uber Engineering — Mobile Map UX](https://www.uber.com/blog/engineering/)

### 1.3 Modern Mobile Auth, Welcome & Role Selection (2025–2026)
- **Single-Screen Value Framing (No Skipped Carousels):** Replace multi-slide onboarding carousels with a single high-impact atmospheric hero + 3 concise local trust/value highlights + thumb-zone primary/secondary CTAs.
  - Reference: [Eleken — Mobile Onboarding UX Patterns](https://www.eleken.co/blog-posts/mobile-app-onboarding-examples) · [Design Studio UI/UX — 2025 Onboarding Trends](https://www.designstudiouiux.com/)
- **Curved Header Over Elevated Card (Login / Sign Up):** Anchor brand atmosphere in a compact curved top header (`~170–200px`) with an overlapping elevated white form card (`-24px` negative margin), eliminating vast empty black/white voids and keeping inputs comfortably above the keyboard.
- **Interactive Role-Preview Self-Selection:** Visual Bento role cards that dynamically preview the chosen persona's color system and capabilities on tap, paired with spring/haptic micro-feedback so users immediately feel the difference between roles.
  - Reference: [Muzli — Modern Mobile Onboarding & Role Selection](https://muz.li/)

---

## 2. Dual-Persona Contrast Matrix: Seeker vs. Worker

Both personas share FixMo's master typography family, brand mark, `AtmosphericHeader` architecture, and spacing grid, while forking **surface palette, accent hierarchy, corner geometry, and navigation dock chrome**.

| Dimension | Seeker — **"Warm Civic Marketplace"** | Worker — **"Field Dispatch Console"** |
| --- | --- | --- |
| **Mental Model** | Calm, trustworthy neighborhood discovery & booking | High-speed operational triage, active dispatch & earnings |
| **Header Atmosphere** | Deep Civic Navy (`#0B1528` → `#132342`) with Cobalt/Sky glow orbs | Carbon-Slate (`#0B1220` → `#111A2E`) with Emerald/Amber telemetry orbs |
| **Page Canvas** | Warm Off-White (`#F8FAFC`) | Cool Slate-Mist (`#F1F5F9`) with higher-contrast `1px` borders (`#CBD5E1`) |
| **Primary Brand Accent** | Cobalt Blue (`#2563EB`) — booking, AI Scan, search | Dispatch Emerald (`#10B981`) — Online status, Accept Job, Earnings |
| **Secondary / Alert Accent** | Sky (`#0EA5E9`) & Soft Indigo tints (`#EEF2FF`) | Field Amber (`#F59E0B`) — Urgent jobs, In-Transit, Pending verification |
| **Card Surface & Border** | Soft Bento White (`#FFFFFF`) · `#E6EAF2` hairline | Crisp Workbench White (`#FFFFFF`) · `#D5DEE9` border + optional `3px` left status rail |
| **Geometry (Corner Radius)** | Friendly rounded Bento: Cards `20px`, Hero `28px`, Chips `999px` | Sharper Workbench precision: Cards `14px`, Hero `22px`, Action Buttons `12px`, Badges `8px` |
| **Floating Bottom Dock** | Frosted Light Pill (`#FFFFFF` / `rgba(255,255,255,0.96)`), Cobalt active pill (`#EFF6FF`), elevated Cobalt AI Scan FAB | **Dark Carbon Floating Dock** (`#0B1220` / `#111A2E`), `1px` subtle rim (`rgba(255,255,255,0.12)`), Emerald active pill (`rgba(16,185,129,0.18)` + `#34D399` icon/label), **no center FAB** (clean 4-tab dispatch bar) |
| **Header Identity Cue** | `"Barangay Tinago, Cebu"` location pill + warm greeting (`"Kumusta, Juan"`) | Live `"ONLINE · DISPATCH READY"` / `"OFFLINE"` toggle pill with `PulseBeacon` (`#10B981` / `#64748B`) + daily earnings/active job readout |
| **Typography & Density** | Generous breathing room, friendly display headlines, category icon tiles | Tighter operational rhythm, `fontVariant: ['tabular-nums']` for PHP (`₱`) payouts, distance (`km`), and response timers |
| **Primary CTA Treatment** | Cobalt solid pill/rounded (`16px`) with `Shadows.glowAccent` | Emerald (`#059669` / `#10B981`) or High-Contrast Carbon (`#0B1220`) full-width `12px` dispatch button |

### Additive V3.5 Worker Console Tokens (`@/constants/theme`)
Keep all V2 and V3 tokens untouched; add a dedicated `worker*` token group:

```ts
// Carbon-Slate Field Dispatch Console Tokens (V3.5)
workerHeaderBg: '#0B1220',        // Carbon-Slate base
workerHeaderMid: '#111A2E',       // Carbon-Slate mid wash
workerHeaderHighlight: '#18243E', // Elevated dark chip/panel
workerDockBg: '#0B1220',          // Dark Carbon Floating Dock
workerDockBorder: 'rgba(255, 255, 255, 0.12)',
workerDockActiveBg: 'rgba(16, 185, 129, 0.18)',
workerDockActiveText: '#34D399',  // High-contrast mint-emerald on carbon
workerDockInactive: '#94A3B8',
workerEmerald: '#10B981',         // Primary dispatch accent
workerEmeraldDark: '#059669',     // Pressed / high-contrast text on light
workerEmeraldTint: '#ECFDF5',     // Soft emerald badge bg
workerEmeraldBorder: '#A7F3D0',
workerAmber: '#F59E0B',           // Urgent / en-route / pending dispatch
workerAmberDark: '#D97706',
workerAmberTint: '#FFFBEB',
workerAmberBorder: '#FDE68A',
workerCanvas: '#F1F5F9',          // Cool slate canvas
workerCardBorder: '#D5DEE9',      // Higher-glare card definition
workerOrbEmerald: 'rgba(16, 185, 129, 0.18)',
workerOrbAmber: 'rgba(245, 158, 11, 0.14)',

// BorderRadius additions
workbenchCard: 14,
workbenchButton: 12,
workbenchBadge: 8,
workbenchHero: 22,
```

---

## 3. 3-Detent Draggable Map Bottom Sheet UX Spec (`Request Details`)

### 3.1 Spatial Layout & Map Viewport Architecture
Instead of locking the map into a static top box, the `LiveLocationMap` fills **100% of the screen (`StyleSheet.absoluteFillObject`)** behind the sheet:
- **No dimming scrim** at `collapsed` or `mid` detents — the map remains 100% pannable, zoomable, and tappable.
- **Floating Top Overlay Chrome:** Translucent dark/frosted circular Back button (top-left, `44×44px`) and Status / ETA pill (top-center or top-right) pinned to `insets.top + 12`.
- **Floating Map Utility Controls:** Quick `"Expand Map"` / `"Show Details"` toggle chip or GPS recenter button anchored just above the sheet's top edge (automatically follows `sheetTranslateY` via `Animated.View` or hides cleanly at `expanded`).

### 3.2 Exact 3-Detent Geometry
Let `H = Dimensions.get('window').height` (computed dynamically via `useWindowDimensions()` so rotation and web resize stay accurate):

| Detent | Visible Sheet Height | Map Visible | Primary Purpose & Content Visible |
| --- | --- | --- | --- |
| **`collapsed` (Peek)** | **`132px` + `insets.bottom`** | **~85%+** | Full-screen live tracking/navigation mode. Shows: drag handle, 1-line job title + status badge, distance/ETA pill, and compact `"Details ↑"` tap affordance. |
| **`mid` (Default)** | **`Math.round(H * 0.52)`** | **~48%** | Balanced working state (default on open). Shows: handle, status + title + budget, assigned worker/seeker card with Call/Chat quick actions, and sticky primary CTA at bottom. |
| **`expanded` (Full)** | **`Math.round(H * 0.84)`** | **~16% peek** | Deep reading & full job inspection. Shows: complete description, diagnostic photo, address & barangay notes, timeline/status log, price breakdown, and secondary actions (cancel/report). |

*Implementation Note:* Keep the sheet container at fixed height `expandedHeight = Math.round(H * 0.84)` anchored to `bottom: 0`, and animate only `transform: [{ translateY }]`:
- `expanded` → `translateY = 0`
- `mid` → `translateY = expandedHeight - midHeight`
- `collapsed` → `translateY = expandedHeight - collapsedHeight`

Animating `translateY` exclusively allows **`useNativeDriver: USE_NATIVE_DRIVER`** for butter-smooth 60fps gestures on iOS/Android and seamless CSS transform performance on Web.

### 3.3 Gesture Physics, Web & Accessibility Fallback
- **Drag Handle Zone:** Top `52px` header area of the sheet (visually a `38×4px` rounded pill `#CBD5E1` centered `10px` from top, with a full `48px+` touch target).
- **PanResponder Mechanics:**
  - Only claims gesture on vertical drags (`Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx)`).
  - Live drag clamps `translateY` between `0` (with subtle `0.25x` rubber-band resistance past bounds) and `maxTranslateY`.
  - **Velocity Fling Rule:** On release, if `Math.abs(vy) > 0.45`, snap one detent in the flick direction (`vy > 0` → down; `vy < 0` → up).
  - **Nearest-Detent Rule:** Otherwise, snap to the detent with minimum Euclidean distance from the release `translateY`.
  - **Spring Config:** `{ tension: 70, friction: 12, useNativeDriver: USE_NATIVE_DRIVER }` (or `{ stiffness: 280, damping: 28, mass: 0.9 }`).
- **Tap-to-Toggle Fallback (Web + Accessibility):**
  - Tapping the grabber bar cycles detents predictably (`collapsed → mid → expanded → collapsed`), and an explicit compact chevron pill (`"Map"` / `"Details"`) lets desktop Web users and screen-reader users switch states with a single click/tap without dragging.
  - Provide `accessibilityRole="button"` and dynamic `accessibilityLabel` (e.g., `"Job details sheet, half expanded. Double tap to expand"`).
- **Nested Scroll Coordination:**
  - Attach `PanResponder` to the **fixed sheet header (grabber + title/status bar)** so dragging the header *always* moves the sheet cleanly without fighting the inner `ScrollView`.
  - Enable inner `ScrollView` scrolling (`scrollEnabled={detent !== 'collapsed'}`), preventing accidental scroll traps when collapsed.

---

## 4. Auth & Role Selection Redesign Spec

All four onboarding/auth screens must eliminate empty black/white voids by using **layered atmospheric composition, grounded card elevation, and thumb-first CTA docks**.

### 4.1 Welcome Screen (`src/app/(auth)/welcome.tsx`)
- **Structure (Full-Viewport, Zero Void):**
  1. **Layered Atmospheric Hero (Top ~52%):** Deep `heroNavy` (`#0B1528`) background with subtle Cobalt (`orbCobalt`) + Emerald (`orbEmerald`) glow orbs, FixMo emblem badge (`56×56px`, rounded `18px`, subtle glass border), location trust pill (`"Barangay Tinago · Cebu City"` with `PulseBeacon`), bold headline (`"Trusted neighborhood repairs, dispatched live."`), and concise 1-line subtitle.
  2. **3 FixMo Value Highlights (Middle):** Compact, high-craft glass/elevated rows (no bloated carousel):
     - **Verified Local Workers** — Barangay-cleared plumbers, electricians & technicians.
     - **Live GPS Dispatch Map** — Track arrival and job progress in real time.
     - **AI Issue Diagnosis** — Snap a photo for instant problem breakdown & fair estimate.
  3. **Anchored Thumb-Zone CTA Dock (Bottom):** Elevated surface card or clean bottom dock with safe-area padding:
     - Primary Cobalt CTA: **`Get Started`** (navigates to Sign Up / Role Selection)
     - Secondary Outlined/Ghost CTA: **`I already have an account · Sign In`**

### 4.2 Login & Sign Up Screens (`src/app/(auth)/login.tsx`, `signup.tsx`)
- **Structure (Curved Header Over Elevated Form Card):**
  1. **Curved `AtmosphericHeader` (`tone="navy"`, `roundedBottom={true}`):** Compact height (`~168–185px` + top inset), back button, FixMo micro-badge, clear title (`"Welcome back"` / `"Create your account"`), and 1-line contextual subtitle.
  2. **Overlapping Elevated Form Card (`marginTop: -24`, `borderRadius: 24`, `#FFFFFF`, `1px` `#E6EAF2` border, `Shadows.card`):**
     - Contains cleanly grouped inputs (`Email`, `Password`, plus `Full Name` / `Phone` on Sign Up) with `48–52px` input heights, leading icons, show/hide password toggle, and inline validation feedback.
     - Full-width primary CTA (`52px` height) inside the card + subtle divider + footer switcher link (`"New to FixMo? Create account"` / `"Already have an account? Sign in"`).
  3. **Keyboard-Safe Scroll:** Wrapped in `KeyboardAvoidingView` + `ScrollView` (`keyboardShouldPersistTaps="handled"`, `contentContainerStyle={{ flexGrow: 1 }}`) so small screens never clip the CTA and tall screens never show raw black/white gaps.

### 4.3 Role Selection Screen (`src/app/(auth)/role-selection.tsx`)
- **Structure (Dynamic Dual-Identity Preview Onboarding):**
  1. **Reactive `AtmosphericHeader`:** Dynamically transitions its tone & eyebrow pill based on the currently highlighted role card:
     - Default / Seeker selected → **`tone="navy"`** (`#0B1528`, Cobalt orb, eyebrow `"WARM CIVIC MARKETPLACE"`)
     - Worker selected → **`tone="emerald"` / Carbon-Slate** (`#0B1220`, Emerald + Amber orbs, eyebrow `"FIELD DISPATCH CONSOLE"`)
  2. **2 Rich Visual Bento Role Cards (Stacked, Full-Width):**
     - **Card 1 — Seeker (`"I Need a Repair"`):**
       - Light warm card (`#FFFFFF`), Cobalt accent icon badge (`#EFF6FF` / `#2563EB`), mini UI preview chips (`"AI Scan"`, `"Live Map"`, `"Verified Workers"`), active state shows `2px` `#2563EB` border + Cobalt checkmark pill.
     - **Card 2 — Worker (`"I'm a Skilled Worker"`):**
       - **Dark Carbon-Slate preview card (`#0B1220`)** (or high-contrast dark header strip inside card) with Emerald (`#10B981`) & Amber (`#F59E0B`) accent chips (`"Dispatch Feed"`, `"Online Toggle"`, `"₱ Earnings"`), immediately letting the user *see and feel* the Field Dispatch Console identity before entering. Active state shows `2px` `#10B981` border + Emerald checkmark pill.
  3. **Anchored Bottom CTA:**
     - Label & color adapt dynamically to selection:
       - Seeker: Cobalt button → **`Continue as Seeker`**
       - Worker: Emerald/Carbon button → **`Continue as Worker`**
     - Sub-note: `"You can switch roles anytime from your profile."`

---

## 5. Clear Local Terminology Guide (Eliminating Paid-Tier Ambiguity)

In Philippine and Southeast Asian consumer apps, the word **"Pro"** strongly signals a **paid subscription tier** (e.g., GrabUnlimited / Canva Pro / ChatGPT Pro). For Barangay Tinago, Cebu, trust comes from **local identity verification and community ratings**, not paid badges.

### Canonical Replacement Table

| Legacy Term (Remove) | V3.5 Replacement (Use) | Context & Rationale |
| --- | --- | --- |
| `Verified Pro` | **`Verified Worker`** | Clearly communicates barangay/ID verification without implying a paid plan. |
| `New Pro` | **`New Worker`** | Warm, accurate onboarding status for newly registered local technicians. |
| `Tinago Pros` | **`Top-Rated Workers`** (or **`Tinago Workers`**) | Highlights community quality & locality rather than a subscription club. |
| `Nearby Pros` / `Repair Pros` | **`Nearby Workers`** / **`Local Workers`** | Plain, everyday Filipino-English terminology for home repair seekers. |
| `Pro Profile` / `Pro Mode` | **`Worker Profile`** / **`Worker Mode`** | Consistent role naming across role switcher, headers, and onboarding. |
| `Become a Pro` | **`Join as a Worker`** | Clear supply-side call to action during onboarding and role switching. |

### Tone & Copy Principles
- **Warm & Civic (Seeker):** `"Trusted neighborhood workers nearby"`, `"Verified Worker · Brgy. Tinago"`, `"Top-Rated Workers"`.
- **Crisp & Operational (Worker):** `"Dispatch Ready"`, `"Active Jobs"`, `"Verified Worker Badge"`, `"Today's Earnings"`.
- **Zero SaaS Jargon:** Avoid `"Pro"`, `"Tier"`, `"Upgrade"`, or `"Unlock"` anywhere in verification or badge flows.

---

## 6. Implementation Handoff Checklist for V3.5

1. **Theme & Primitives:** Add `worker*` Carbon-Slate/Emerald/Amber tokens + `workbench*` radii to `@/constants/theme`; add `tone="carbon"` (or worker-console mode) to `AtmosphericHeader`.
2. **Worker Shell & Screens:** Apply Dark Carbon Floating Dock (`#0B1220`, Emerald active pill) to `(worker)/_layout.tsx` and apply `14px` workbench cards, Carbon-Slate headers, and tabular metrics across Worker screens.
3. **Request Details Map Sheet:** Build a reusable pure-RN `DraggableMapSheet` component (`collapsed: 132px`, `mid: 52%`, `expanded: 84%`, `PanResponder` + `Animated.spring` + tap-to-toggle + full-bleed map underneath) and wire it into Request Details.
4. **Auth & Role Selection:** Upgrade `welcome.tsx`, `login.tsx`, `signup.tsx`, and `role-selection.tsx` (or `AuthScreen.tsx`) with layered atmospheric heroes, curved header + overlapping elevated card, and live Seeker/Worker identity previews.
5. **Terminology Sweep:** Replace all user-facing `Verified Pro` / `New Pro` / `Tinago Pros` / `Pros` copy across `src/` with the canonical `Worker` terminology table above.
