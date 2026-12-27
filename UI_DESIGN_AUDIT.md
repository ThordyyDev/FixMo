# FixMo Deep Visual UI/UX Design Audit

**Audit Scope:** All mobile screens, navigation bars, modals, bottom sheets, and shared UI primitives across Seeker Mode, Worker Mode, and Auth.  
**Reference Standard:** Production utility & on-demand service apps (Grab, inDrive, Airbnb, TaskRabbit) + `appllama-app-design-skill` native fidelity & anti-slop criteria.  
**Status:** Audit Only — **No code changes implemented yet.** Review, approve, or reject individual items before implementation.

---

## Executive Summary & Classification Overview

| Classification | Count | Components / Screens |
| --- | :---: | --- |
| **Excellent — retain** | 3 | `ToastBanner`, `NotificationCenterSheet`, `AuthScreen` (3-step flow) |
| **Good — minor polishing** | 6 | `Request Service` (`request.tsx`), `Request Details` (`request-details.tsx`), `AI Damage Scan` (`scan.tsx`), `Worker Profile` (`worker-profile.tsx`), `FloatingSeekerTabBar`, `FloatingWorkerTabBar` |
| **Average — requires refinement** | 7 | `Seeker Home` (`index.tsx`), `Find a Worker` (`search.tsx`), `RatingPromptCard`, `ChatThreadScreen`, `Worker Verification Documents` (`documents.tsx`), `Button`, `TextInput` |
| **Poor — requires significant improvement** | 6 | `Seeker Requests` (`requests.tsx`), `Seeker Profile` (`profile.tsx`), `Worker Dashboard` (`(worker)/index.tsx`), `Worker Job Orders` (`(worker)/requests.tsx`), `Worker Request Details` (`(worker)/request-details.tsx`), `Worker Profile & Modals` (`(worker)/profile.tsx`) |
| **Very poor — requires redesign** | 1 | Hidden plain `Modal` confirmation dialogs (`(worker)/requests.tsx`, `(seeker)/request-details.tsx`, `(seeker)/profile.tsx`) |

### Top 5 Systemic Visual Problems Across FixMo
1. **Inconsistent Modal / Confirmation Grammar:** While `ConfirmBottomSheet` exists (`src/components/ConfirmBottomSheet.tsx`), **`(worker)/requests.tsx`**, **`(seeker)/request-details.tsx`**, and **`(seeker)/profile.tsx`** still use legacy center-screen white `Modal` popups (`cancelModalCard` / `modalCard`) with `BorderRadius.lg` and harsh dark backdrops.
2. **Card Soup in Worker Mode & Request Lists:** `(worker)/index.tsx`, `(worker)/requests.tsx`, and `(seeker)/requests.tsx` still stack heavy bordered white cards containing nested gray boxes, multiple status pills, and divider lines — creating visual noise compared to the cleaner map-first sheet style now used in `request.tsx` and `request-details.tsx`.
3. **Inconsistent Safe-Area & Bottom Tab Clearance:** `(worker)/index.tsx` hardcodes `paddingTop: 52` on the hero banner instead of using `useSafeAreaInsets().top`; `(worker)/requests.tsx` and `(seeker)/messages.tsx` use `Spacing.huge` (`40px`) bottom padding which can still crowd the floating pill tab bar (`~76px` tall).
4. **Surface & Shape Drift (`borderCurve: 'continuous'` + `borderRadius`):** Newly upgraded screens use `borderCurve: 'continuous'` and `BorderRadius.xl`/`xxl`, while older cards (`Card.tsx`, `(worker)/requests.tsx`, `RatingPromptCard.tsx`, `StatusBadge.tsx`) mix `BorderRadius.xs` (`4px`), `BorderRadius.md` (`10px`), `BorderRadius.lg` (`14px`), and `BorderRadius.xl` (`18px`) on the same screen.
5. **Hidden Inline Form Modals:** `(worker)/profile.tsx` uses a full-screen slide `Modal` (`showWorkerProfileModal`, `showServicesModal`) with a hand-rolled header (`arrow-back` instead of `chevron-back` used everywhere else), and `(seeker)/profile.tsx` uses a centered dialog for editing 3 text inputs instead of a clean bottom sheet or dedicated screen.

---

## 1. Seeker Mode Screens

### 1.1 Seeker Home Screen
- **File:** `src/app/(seeker)/index.tsx`
- **Visual Design Rating:** **6.8 / 10**
- **Classification:** **Average — requires refinement**
- **Specific Design Problems:**
  1. **Unbalanced Hero & Pill Proportions:** `aiHeroCard` (`padding: 18`) has a large vertical footprint (~155px) above the fold, pushing `Quick-Track Active Job` and `Barangay Tinago Desks` down; on smaller Android screens, `Tinago Safety & Quality Standards` is partially cut off by the floating tab bar.
  2. **Competing Top Controls:** The top `Barangay Tinago, Cebu v` pill looks like an interactive location dropdown (`chevron-down`), yet tapping it navigates to `/(seeker)/search` instead of opening a Purok/zone selector.
  3. **Horizontal `standardCard` Text Density:** At `width: 244`, 3-line descriptions (`standardDesc`) + `StatusBadge` create uneven card heights if font scaling is enabled.
  4. **Inconsistent Scroll Clearance:** `scrollContent` uses `paddingBottom: Spacing.xxxl + Spacing.md` (`48px`), which is tighter than the floating `FloatingSeekerTabBar` height (`~82px` including `centerFab` overhang and bottom inset).
- **Why Ineffective:** A resident opening Home expects immediate access to categories and active jobs without scrolling past a tall banner, and a misleading chevron (`v`) on a location pill breaks platform expectations.
- **Recommended Improvements (Refinement):**
  - Replace `chevron-down` on `locationPill` with a subtle `location` pin icon (or wire it to a quick zone sheet) so the icon matches its action.
  - Tighten `aiHeroCard` into a sleek horizontal/compact banner (`flexDirection: 'row'`, ~88–96px tall) so **Service Categories**, **Barangay Tinago Desks**, and **Quick-Track Active Job** all sit comfortably above the fold.
  - Increase `scrollContent.paddingBottom` to `104` so the bottom carousel clears the floating camera FAB cleanly.

---

### 1.2 Find a Worker (List & Map)
- **File:** `src/app/(seeker)/search.tsx`
- **Visual Design Rating:** **7.4 / 10**
- **Classification:** **Average — requires refinement**
- **Specific Design Problems:**
  1. **Badge & Pill Overload on Worker Cards (`styles.workerCard`):** Each worker card currently stacks: `Avatar` + green check + `Available` badge + `Barangay Verified` pill (square `BorderRadius.xs`) + `★ Rating` pill (round `BorderRadius.full`) + `50m away` pill (round `BorderRadius.full`) + service category pills (square `BorderRadius.xs`). Mixing `4px` and `9999px` radii inside one card looks assembled from parts.
  2. **Hardcoded Map Height (`height={560}`):** In Map mode, `TinagoMapView` uses a fixed `560px` height inside `fullBleedMapWrap` (`flex: 1`) instead of filling the dynamic container height, which can clip or leave a gap on taller/shorter phones.
  3. **Single Floating Card in Map Mode:** `floatingMapWorkerCard` always shows `filteredWorkers[0]` even when the user taps another pin (pin tap navigates directly instead of previewing).
- **Why Ineffective:** Mixed corner radii (`4px` vs `9999px`) and 4 competing badges per card dilute attention from the worker's name, rating, and primary CTA.
- **Recommended Improvements (Refinement):**
  - Standardize all inline metadata chips inside `workerCard` to `BorderRadius.full` (or clean inline text `★ 4.9 (12) • 50m away • Verified`) to eliminate badge clutter.
  - Make `TinagoMapView` support `flex: 1` (`height="100%"` / `onLayout`) in `fullBleedMapWrap` so it fits every Android/iOS aspect ratio edge-to-edge.
  - Increase `scrollContent.paddingBottom` to `104` for tab bar clearance.

---

### 1.3 Public Worker Profile
- **File:** `src/app/(seeker)/worker-profile.tsx`
- **Visual Design Rating:** **7.8 / 10**
- **Classification:** **Good — minor polishing**
- **Specific Design Problems:**
  1. **Square-vs-Circle Inconsistency:** `avatarOverlapBox` uses a rounded square (`borderRadius: BorderRadius.xl`), whereas every other screen uses circular `Avatar` components.
  2. **StatusBar Contrast:** Uses `<StatusBar style="light" />` over the cobalt hero banner (`Colors.accent`), which is good, but `heroBanner` has no subtle bottom border/fade and the overlapping avatar lacks `borderCurve: 'continuous'`.
  3. **Sticky Bottom CTA Clearance:** Uses `paddingBottom` on `stickyFooter`, good, but `reviewsSection` uses bordered `reviewEmptyCard` instead of a clean unboxed empty state.
- **Recommended Improvements (Minor Polishing):**
  - Add `borderCurve: 'continuous'` to `avatarOverlapBox`, `statsCard`, `infoCard`, and `reviewCard`.
  - Unbox `reviewEmptyCard` to match FixMo's clean `EmptyState` pattern.

---

### 1.4 AI Diagnostic Scan
- **File:** `src/app/(seeker)/scan.tsx`
- **Visual Design Rating:** **8.0 / 10**
- **Classification:** **Good — minor polishing**
- **Specific Design Problems:**
  1. **Abrupt Sheet Height Jumps:** Transitioning from `viewfinder` (compact sheet) → `confirm` → `analyzing` → `result` snaps sheet height without layout animation.
  2. **Confirm Step Copy Redundancy:** Both `viewfinderHint` (above the sheet) and `sheetDesc` (inside the sheet) explain the same action during `confirm` and `analyzing`.
  3. **Low-Confidence Grid Alignment:** `fallbackGrid` (2×2 category buttons) uses `BorderRadius.lg` while other chips use `BorderRadius.full`.
- **Recommended Improvements (Minor Polishing):**
  - Remove duplicate hint text above the sheet during `confirm` / `analyzing` so the photo remains unobstructed.
  - Smooth the progress bar fill (`Animated.timing` width or scaleX) and unify `fallbackBtn` radius with `BorderRadius.xl` + `borderCurve: 'continuous'`.

---

### 1.5 Request Service (Map-First Booking Sheet)
- **File:** `src/app/(seeker)/request.tsx`
- **Visual Design Rating:** **8.4 / 10**
- **Classification:** **Good — minor polishing**
- **Specific Design Problems:**
  1. **Fixed `mapHeight = 250 + insets.top`:** On compact phones (~667–740px tall), 250px+ map plus a 22px sheet overlap leaves slightly tighter scroll space above the keyboard when typing `Problem Description`.
  2. **Unused Legacy Styles / Dead Code:** `SAMPLE_PHOTOS` & `handleSelectPhoto` are still unused in `request.tsx` (flagged by ESLint warnings).
  3. **TextInput Multiline Height:** `descInput` (`minHeight: 74`) inside `TextInput` can feel slightly cramped when `aiSummary` pre-fills 2–3 sentences from Gemini Vision.
- **Recommended Improvements (Minor Polishing):**
  - Use `useWindowDimensions()` (`Math.round(height * 0.31)`) for `mapHeroWrap` so the map scales proportionally on both small and tall phones.
  - Remove dead `SAMPLE_PHOTOS` / `handleSelectPhoto` code and bump `descInput` `minHeight` to `88`.

---

### 1.6 Seeker Requests List
- **File:** `src/app/(seeker)/requests.tsx`
- **Visual Design Rating:** **5.8 / 10**
- **Classification:** **Poor — requires significant improvement**
- **Specific Design Problems:**
  1. **Heavy Nested Boxes (`card` → `workerRow` → `Message` button → `cardDivider` → `Rate Service ★`):** Each completed request card has 2 nested bordered/shaded containers, 3 pills (`PLUMBING`, `• Completed`, `Diagnostic Photo Attached`), and 2 stacked action rows (`Message` + `Rate Service ★`), making a 4-item list feel visually exhausting.
  2. **Emoji/Glyph Inconsistency:** `Rate Service ★` uses a Unicode star character inside a button label instead of an `Ionicons` `star` icon (`leftIcon`), violating native icon consistency.
  3. **Missing Haptics & Spring Feedback on Segmented Tabs:** `Active | Completed | Closed` switcher snaps with zero haptic tick.
  4. **Hidden Cancel Confirmation Modal:** Uses a custom centered `ConfirmBottomSheet`? *(Check: `requests.tsx` uses `ConfirmBottomSheet` — good, whereas `request-details.tsx` still uses a legacy centered `Modal`!)*
- **Why Ineffective:** Nested boxes and competing buttons blur the primary action on each card (`Track Live` or `Rate Service`).
- **Recommended Improvements (Significant Improvement):**
  - Simplify each request card into a cleaner 3-part layout: **(1) Top row:** Category text + `StatusBadge`; **(2) Middle:** Description + compact `Address • Date` line + flat inline worker row (no gray `surfaceSecondary` box); **(3) Bottom:** Single clean CTA row (`Cancel` + `Details`, or `Track Live`, or `Rate Service`).
  - Replace the Unicode `★` in `Rate Service ★` with `leftIcon={<Ionicons name="star" size={14} color={Colors.textInverse} />}`.
  - Add `Haptics.selectionAsync()` on tab switch and increase `content.paddingBottom` to `104`.

---

### 1.7 Seeker Request Details (Live Tracking Sheet)
- **File:** `src/app/(seeker)/request-details.tsx`
- **Visual Design Rating:** **8.1 / 10** (Active Map View) / **6.2 / 10** (Completed / Hidden Modals)
- **Classification:** **Good — minor polishing** (with 1 **Very poor** hidden modal)
- **Specific Design Problems:**
  1. **Hidden Legacy Modals (`isMessageModalVisible`, `isCancelModalVisible`):** Lines 738–801 & 1050+ still render **centered rectangular `Modal` popups** (`cancelModalBackdrop` / `cancelModalCard` with `BorderRadius.lg`) instead of `ConfirmBottomSheet`!
  2. **Completed View Layout Gap:** When `request.status === 'completed'`, it falls back to the standard `Header` + `ScrollView` with `RatingPromptCard` + `stepperCard` + `sectionCard` (still 3 stacked cards).
  3. **Map Hero Fixed Height (`290 + insets.top`):** Should scale via `useWindowDimensions()` (~38% of screen height).
- **Recommended Improvements:**
  - **Replace both `isMessageModalVisible` and `isCancelModalVisible` `Modal`s with `ConfirmBottomSheet`** so cancel/info confirmations match the rest of the app's swipeable sheet language.
  - Scale `mapHeroHeight` dynamically with `useWindowDimensions()`.

---

### 1.8 Seeker Messages & Chat Thread
- **Files:** `src/app/(seeker)/messages.tsx`, `src/components/ChatThreadScreen.tsx`
- **Visual Design Rating:** **7.3 / 10**
- **Classification:** **Average — requires refinement**
- **Specific Design Problems:**
  1. **Bottom Padding Under Floating Tab Bar (`messages.tsx`):** `scrollContent` needs `paddingBottom: 104` so the last chat row isn't covered by the floating tab bar.
  2. **Double Header + Context Strip (`ChatThreadScreen.tsx`):** Top has `Header` (56px) + `contextStrip` (address + status badge) below it, which is informative, but `Unread (N)` badge in `messages.tsx` uses a long pill (`Unread (2)`) instead of a clean compact count badge (`2`).
  3. **Android Keyboard Handling (`ChatThreadScreen.tsx`):** `KeyboardAvoidingView` has `behavior={Platform.OS === 'ios' ? 'padding' : undefined}`, which can occasionally let the keyboard cover quick-reply chips on some Android devices if `softwareKeyboardLayoutMode` isn't `resize`.
- **Recommended Improvements (Refinement):**
  - Change `Unread (N)` pill in `messages.tsx` (and `(worker)/messages.tsx`) to a clean circular/pill counter (`2`) next to the timestamp, matching iOS/WhatsApp/Messenger conventions.
  - Add `paddingBottom: 104` on `messages.tsx` list content.

---

### 1.9 Seeker Profile
- **File:** `src/app/(seeker)/profile.tsx`
- **Visual Design Rating:** **5.9 / 10**
- **Classification:** **Poor — requires significant improvement**
- **Specific Design Problems:**
  1. **Pure White Background Collision (`styles.screen`):** Uses `backgroundColor: Colors.surface` (`#FFFFFF`) instead of `Colors.background` (`#F4F7FB`), while `menuGroup` is *also* white (`#FFFFFF`) with a 1px `#EAECF0` border — making the grouped sections blend flatly into the page instead of popping cleanly like Settings cards.
  2. **Excessive Profile Header Text Stack:** `profileInfo` stacks 5 text lines (`displayName`, `@handle`, `Service Seeker • Barangay Tinago`, `email`, `phone`) next to the avatar, making the top block look cramped and unbalanced.
  3. **Legacy Centered Modals (`showEditModal`, `infoModal`):** Both "Personal Information" edit form and "Helpdesk / About FixMo" use plain centered `Modal` cards (`modalCard`) instead of `ConfirmBottomSheet` / slide-up sheet.
  4. **Sign Out Button Placement & Tab Bar Clearance:** Full-width outlined Sign Out button sits mid-screen with `scrollContent` `paddingBottom: Spacing.huge` (`40px`).
- **Recommended Improvements (Significant Improvement):**
  - Switch `styles.screen` background to `Colors.background` (`#F4F7FB`) so white grouped `menuGroup` cards have crisp separation (matching modern iOS Settings).
  - Simplify `profileInfo` to 3 clean lines (`Full Name`, `@username • Service Seeker`, `Phone / Email` pill or subtitle).
  - Migrate `infoModal` to `ConfirmBottomSheet` and `showEditModal` to a clean bottom sheet with proper keyboard handling.

---

## 2. Worker Mode Screens

### 2.1 Worker Dashboard
- **File:** `src/app/(worker)/index.tsx`
- **Visual Design Rating:** **5.6 / 10**
- **Classification:** **Poor — requires significant improvement**
- **Specific Design Problems:**
  1. **Hardcoded Notch Padding (`paddingTop: 52`):** `heroBanner` hardcodes `paddingTop: 52` instead of `insets.top + 12`, which causes inconsistent spacing on phones with taller punch-hole cameras or gesture bars.
  2. **Overloaded Hero Header:** Inside `heroBanner`, there are **5 competing status elements**: `Online • Accepting Tinago Jobs` + `Pending/Verified` pill + `Bell` button + `Pending Barangay Verification` role tag + `You are Available for Dispatch / Go Offline` toggle bar.
  3. **Stats Cards Overlap Margin (`marginTop: -28`):** The 3 overlapping stat cards sit tightly over the bottom of `heroBanner`, and `pendingBannerWrap` + `Incoming Job Requests` + `Active & Scheduled Jobs` all use different card border/shadow styles (`Shadows.card` vs `Shadows.subtle` vs `warningLight` border).
  4. **Plain `noLeadsBox` Empty State:** Duplicates a custom boxed empty state instead of using the unboxed `EmptyState` component.
  5. **Insufficient Bottom Scroll Padding:** `scrollContent` uses `paddingBottom: Spacing.huge` (`40px`), risking overlap with `FloatingWorkerTabBar`.
- **Why Ineffective:** A technician opening the dashboard needs 2 things immediately: **(1) Online/Offline toggle** and **(2) New Leads / Active Jobs**. Currently those are buried under redundant verification status labels.
- **Recommended Improvements (Significant Improvement):**
  - Use `useSafeAreaInsets().top + 12` in `heroBanner`.
  - Consolidate the top bar to: **Avatar + Name + Rating** on the left, **Verification Pill + Bell** on the right, and **1 clean Online/Offline switch bar** below.
  - Unify card radii (`BorderRadius.xl`, `borderCurve: 'continuous'`) and replace `noLeadsBox` with unboxed `EmptyState`.
  - Increase `scrollContent.paddingBottom` to `104`.

---

### 2.2 Worker Job Orders & Leads
- **File:** `src/app/(worker)/requests.tsx`
- **Visual Design Rating:** **5.4 / 10**
- **Classification:** **Poor — requires significant improvement**
- **Specific Design Problems:**
  1. **Hidden Legacy Confirmation Modal (`confirmModal`):** Lines 485–525 render a plain centered `Modal` (`modalCard`) for Decline / Complete Job instead of `ConfirmBottomSheet`.
  2. **Dead Unused Styles Bloat:** `styles` still contains ~70 lines of unused `detailModalCard` / `detailModalHeader` styles from an older modal version.
  3. **Cramped Card Hierarchy:** Each job card mixes `categoryBadge` (`BorderRadius.xs`), `StatusBadge` (`BorderRadius.full`), `Diagnostic Photo Attached` text, `Preferred Schedule` text, a gray `clientRow` box (`surfaceSecondary`), a divider, and 2 buttons.
  4. **Missing Haptics & Tab Clearance:** Tab switcher has no haptic tick; `content.paddingBottom` is `Spacing.huge` (`40px`).
- **Recommended Improvements (Significant Improvement):**
  - Replace `confirmModal` `Modal` with `ConfirmBottomSheet` + `ToastBanner` feedback.
  - Remove dead `detailModal*` styles, flatten `clientRow` (remove gray background box), and add `borderCurve: 'continuous'` + `paddingBottom: 104`.

---

### 2.3 Worker Request Details
- **File:** `src/app/(worker)/request-details.tsx`
- **Visual Design Rating:** **6.0 / 10**
- **Classification:** **Poor — requires significant improvement**
- **Specific Design Problems:**
  1. **Card Soup (5+ Stacked Cards):** Unlike Seeker `request-details.tsx` (which now uses the clean full-bleed map + single floating white sheet), Worker `request-details.tsx` still stacks separate white cards for: `Job Progress Stepper`, `Client Pinned Location Map`, `Problem Description`, `Diagnostic Photo`, `Client Info`, and `Sticky Action Footer`.
  2. **5-Step Progress Segment Labels:** `WORKER_STEPS` uses 5 tiny segments (`Accepted`, `On the Way`, `Arrived`, `In Service`, `Completed`), which are cramped on 360dp-wide Android screens.
  3. **Legacy `confirmModal`:** Uses centered `Modal` instead of `ConfirmBottomSheet`.
- **Recommended Improvements (Significant Improvement):**
  - Adopt the same **Map-First + Single White Bottom Sheet** (when active `Pending` → `In Service`) or **Unified Summary Card** (when `Completed` / `Closed`) used in Seeker `request-details.tsx`.
  - Replace legacy `confirmModal` with `ConfirmBottomSheet`.

---

### 2.4 Worker Verification Documents
- **File:** `src/app/(worker)/documents.tsx`
- **Visual Design Rating:** **7.2 / 10**
- **Classification:** **Average — requires refinement**
- **Specific Design Problems:**
  1. **Dark Navy Summary Card Contrast (`summaryCard`):** Good hierarchy overall, but `docCard` buttons (`uploadBtnPrimary` / `uploadBtnOutline`) are custom `Pressable`s instead of the shared `Button` component — meaning they lack spring scale (`0.96`), haptics, and `borderCurve: 'continuous'`.
  2. **Lightbox Modal (`previewDoc`):** Close button (`36x36` or padding `4`) lacks safe-area top inset (`insets.top`), so on notched phones the close `X` can sit too close to the status bar.
- **Recommended Improvements (Refinement):**
  - Add `useSafeAreaInsets().top` padding to `lightboxHeader`.
  - Add spring press feedback + `borderCurve: 'continuous'` to `uploadBtn` (or reuse `Button` `size="sm"`).

---

### 2.5 Worker Profile & Management Modals
- **File:** `src/app/(worker)/profile.tsx`
- **Visual Design Rating:** **5.5 / 10**
- **Classification:** **Poor — requires significant improvement**
- **Specific Design Problems:**
  1. **Same White-on-White Collision as Seeker Profile:** `screen` is `#FFFFFF` with `#FFFFFF` bordered `menuGroup` cards.
  2. **Giant Monolithic File (1,870 lines) with 2 Full-Screen Modals:** `showWorkerProfileModal` and `showServicesModal` use `arrow-back` (inconsistent with `chevron-back` in `Header.tsx`) and custom headers instead of `<Header />`.
  3. **Custom Info Modal (`infoModal`):** Still uses a plain centered `Modal` instead of `ConfirmBottomSheet`.
  4. **Missing Bottom Tab Clearance:** `scrollContent` uses `paddingBottom: Spacing.huge` (`40px`).
- **Recommended Improvements (Significant Improvement):**
  - Switch `screen` background to `Colors.background` (`#F4F7FB`) so grouped cards stand out crisply.
  - Standardize modal headers to `<Header backIconName="chevron-back" />` and replace `infoModal` with `ConfirmBottomSheet`.
  - Bump `scrollContent.paddingBottom` to `104`.

---

## 3. Shared Components & Hidden Overlays

| Component | File | Rating | Classification | Key Visual Findings & Recommendations |
| --- | --- | :---: | --- | --- |
| **ToastBanner** | `src/components/ToastBanner.tsx` | **9.0 / 10** | **Excellent — retain** | Crisp dark `#0B1528` floating pill, smooth spring entrance, auto-dismiss, safe top inset. |
| **NotificationCenterSheet** | `src/components/NotificationCenterSheet.tsx` | **8.8 / 10** | **Excellent — retain** | Clean hairline-separated feed, distinct context icons, unread tint, compact header, safe bottom inset. |
| **AuthScreen** | `src/components/AuthScreen.tsx` | **8.5 / 10** | **Excellent — retain** | Cohesive 3-step dark navy -> clean white form flow; keep untouched for auth stability. |
| **FloatingSeekerTabBar / FloatingWorkerTabBar** | `(seeker)/_layout.tsx`, `(worker)/_layout.tsx` | **7.9 / 10** | **Good — minor polishing** | Looks modern and balanced; add subtle `scale` spring on `centerFab` and keep `104px` bottom padding on all tabbed screens so content never hides behind it. |
| **ConfirmBottomSheet** | `src/components/ConfirmBottomSheet.tsx` | **8.2 / 10** | **Good — minor polishing** | Smooth `PanResponder` swipe-to-dismiss + safe bottom padding; ensure all legacy centered `Modal` alerts across the app migrate to this component. |
| **Button** | `src/components/Button.tsx` | **7.6 / 10** | **Average — requires refinement** | Great spring scale (`0.96`) & haptics; add `borderCurve: 'continuous'` and ensure `title` uses `numberOfLines={1}` + `adjustsFontSizeToFit` (minimumScale `0.85`) as a safety net against `...` truncation. |
| **TextInput** | `src/components/TextInput.tsx` | **7.5 / 10** | **Average — requires refinement** | Clean focus & error states; add `borderCurve: 'continuous'` and slightly softer background (`Colors.background` `#F4F7FB` inside white sheets) so inputs read cleanly inside white cards. |
| **StatusBadge** | `src/components/StatusBadge.tsx` | **7.2 / 10** | **Average — requires refinement** | Crisp semantic colors, but `paddingVertical: 2` on `sm` makes pills slightly tight on Android; `paddingVertical: 3.5` gives better vertical centering. |
| **RatingPromptCard** | `src/components/RatingPromptCard.tsx` | **7.4 / 10** | **Average — requires refinement** | Good star & tag flow; replace `Submit 5★ Review` Unicode star with `Ionicons` `star` icon and add `Haptics.selectionAsync()` on star taps. |
| **Header** | `src/components/Header.tsx` | **7.8 / 10** | **Good — minor polishing** | Clean centered title/subtitle; `backButton` (`Layout.touchTargetMin`) works well, though circular subtle surface tint on modal headers feels more modern. |
| **Legacy Centered `Modal` Dialogs** | `(worker)/requests.tsx`, `(seeker)/request-details.tsx`, `(seeker)/profile.tsx`, `(worker)/profile.tsx` | **3.5 / 10** | **Very poor — requires redesign** | Abrupt fade-in white boxes (`BorderRadius.lg`) with cramped button rows clash completely with FixMo's swipeable `ConfirmBottomSheet` pattern. Replace all 5 with `ConfirmBottomSheet`. |

---

## 4. Recommended Implementation Order (For Your Approval)

1. **Pass 1 — Shared Primitives & Hidden Dialogs (Highest ROI):**
   - Replace all 5 legacy centered confirmation/info `Modal`s with `ConfirmBottomSheet`.
   - Polish `Button` (`borderCurve: 'continuous'`, truncation guard), `TextInput` (`borderCurve: 'continuous'`), `StatusBadge` vertical centering, and `RatingPromptCard` haptics/icon.
2. **Pass 2 — Worker Mode Visual Overhaul:**
   - Fix `(worker)/index.tsx` safe-area top inset, simplify hero status clutter, unify card radii, and add `104px` tab-bar clearance.
   - Declutter `(worker)/requests.tsx` cards & remove dead modal styles.
   - Upgrade `(worker)/request-details.tsx` to match Seeker's clean Map-First / Unified Summary layout.
   - Fix white-on-white background & modal headers in `(worker)/profile.tsx`.
3. **Pass 3 — Seeker Mode Final Polish:**
   - Compact `aiHeroCard` & fix `locationPill` icon in `(seeker)/index.tsx`.
   - Unify pill radii on `(seeker)/search.tsx` worker cards & make Map View height responsive (`flex: 1`).
   - Declutter `(seeker)/requests.tsx` cards & fix `Rate Service ★` icon.
   - Fix white-on-white background & cramped header in `(seeker)/profile.tsx`, and use compact unread count badges in `(seeker)/messages.tsx` & `(worker)/messages.tsx`.

---

*Reply with which passes or specific items you approve (or want to skip/adjust), and I will implement them cleanly without breaking any Supabase, Auth, GPS, Chat, or AI Scan logic.*
