# FixMo V3.9 — Floating Quick Profile Pop-Up, Compact 4-Column Categories & Dedicated Edit Profile Spec

> **Status:** Implementation-Ready UX & Component Spec (V3.9)  
> **Target Implementers:** Subagent 3 (`QuickProfileSheet` + `(seeker)/index.tsx`) & Subagent 4 (`(seeker)/edit-profile.tsx`, `(worker)/edit-profile.tsx`, profile route wiring)  
> **Runtime Constraints:** Expo Go (Android/iOS) & Web safe — pure React Native `Animated` with `USE_NATIVE_DRIVER` (`@/constants/motion`), zero new native modules, full `useReducedMotion()` support, and strict WCAG AA contrast.

---

## 1. Modern `QuickProfileSheet` Floating Card

**Target File:** `src/components/QuickProfileSheet.tsx`  
**UX Benchmarks:** Discord Profile V2 floating card, Airbnb host preview, Apple Contacts / HIG popover sheet, Grab driver preview.

### 1.1 Architectural Shift
Replace the heavy, full-width `FormBottomSheet` wrapper (which currently feels like a form dialog with a boxy gray bio card and stacked list rows) with a **centered/lower-third floating modal card** inside `<Modal transparent statusBarTranslucent animationType="none">`.

- **Preserve 100% Prop Compatibility:** Keep `QuickProfileData` and `QuickProfileSheetProps` unchanged so all existing callers (`request-details`, `chat`, `messages`, `search`, etc.) work with zero breaking changes.
- **Backdrop:** Full-screen `Colors.scrim` (`rgba(11, 21, 40, 0.48)`) that fades in (`0 → 1`) and dismisses the card when tapped outside.
- **Card Container:**
  - Width: `100%` with `maxWidth: 380`, horizontal screen margin `Spacing.lg` (`16px`).
  - Positioning: Centered vertically with slight thumb-friendly bias (`justifyContent: 'center'`, bottom safe-area padding), max height `82%` with internal `ScrollView` fallback for small screens.
  - Surface: `Colors.surface` (`#FFFFFF`), `borderRadius: BorderRadius.xxl` (`24`), `borderCurve: 'continuous'`, `overflow: 'hidden'`, `Shadows.floating`, hairline border `1px` `Colors.bentoBorder`.

### 1.2 Visual Anatomy (Top to Bottom)

1. **Compact Dark Mini-Banner (`height: 76`):**
   - Background: `isWorkerAccent ? WorkerTheme.headerBg : Colors.heroNavy` (`#0B1220` / `#0B1528`).
   - **STRICT RULE — Zero Cartoon Circles:** Do **not** render decorative glow orbs, bubbles, or overlapping circles inside the banner. Keep it clean, architectural, and razor-sharp with a subtle `1px` bottom accent edge (`rgba(255,255,255,0.08)`).
   - **Top-Left Role Tag (optional micro-pill):** Subtle translucent pill (`Colors.heroSurface`, `Colors.heroBorder`) showing `"Skilled Worker"` or `"Resident"` in `10px–11px` semibold `Colors.heroTextSubtle`.
   - **Top-Right Close Button:** `34×34` circular button (`Colors.heroSurface`, `borderColor: Colors.heroBorder`, `borderWidth: 1`) with `Ionicons name="close" size={18} color={Colors.textInverse}` and `hitSlop={10}` (meets 44pt+ touch target).

2. **Overlapping Centered Avatar:**
   - Centered horizontally, overlapping the banner boundary by half its height (`marginTop: -38`).
   - Outer white ring container: `padding: 3`, `borderRadius: BorderRadius.full`, `backgroundColor: Colors.surface`, `Shadows.card`.
   - Inner `<Avatar size="xl" />` (`72×72`), `isVerified={profile.role === 'worker' && Boolean(profile.isVerified)}`, tappable to open existing `ImageLightboxModal` when `profile.avatarUrl` exists.

3. **Centered Identity & Inline Status Pills:**
   - **Name:** `Typography.sizes.lg` (`18`), `Typography.weights.bold`, `Colors.textPrimary`, `textAlign: 'center'`, `numberOfLines={2}`, `marginTop: Spacing.sm`.
   - **Subtitle (Trade / Handle):** `Typography.sizes.xs` (`12`), `Colors.textSecondary`, `textAlign: 'center'`, `numberOfLines={1}`, `marginTop: 2`.
   - **Inline Pills Row:** `flexDirection: 'row'`, `flexWrap: 'wrap'`, `justifyContent: 'center'`, `gap: Spacing.xs`, `marginTop: Spacing.sm`:
     - **Verified Pill** (workers with `isVerified`): `Colors.successLight` bg, `Colors.successBorder` border, `checkmark-circle` icon (`12px`, `Colors.success`), `"Verified"` (`Colors.successDark`, `11px` semibold).
     - **Rating Pill** (`hasRating`): `Colors.warningLight` bg, `Colors.warningBorder` border, `star` icon (`11px`, `Colors.warning`), `"{rating.toFixed(1)} ({reviewCount})"` (`Colors.warningDark`, `tabular-nums`).
     - **Jobs Pill** (`hasPastJobs`): `accentLight` bg, `accentBorder` border, `briefcase-outline` icon (`11px`, `accentColor`), `"{count} jobs"` (or `"1 job"`, `tabular-nums`).

4. **Soft 2-Line Bio (No Gray Box!):**
   - Only rendered when `profile.bio` is truthy.
   - **No background box, no border.** Rendered directly on the white card surface with `paddingHorizontal: Spacing.md`, `marginTop: Spacing.md`.
   - Typography: `Typography.sizes.sm` (`14`), `lineHeight: 20`, `Colors.textSecondary`, `textAlign: 'center'`, `numberOfLines={2}`.

5. **Horizontal Icon-Action Bar (`Call`, `Message`, `Directions`, `Copy`):**
   - Placed in a balanced horizontal row (`flexDirection: 'row'`, `justifyContent: 'center'`, `gap: Spacing.md`, `marginTop: Spacing.lg`).
   - Only render available actions:
     - **Call** (`canCall`): `call-outline`
     - **Message** (`Boolean(onMessage)`): `chatbubble-outline`
     - **Directions** (`Boolean(onDirections)`): `navigate-outline`
     - **Copy** (`Boolean(profile.phone || profile.address)`): `copy-outline` (switches to `checkmark` + `"Copied"` in `Colors.successLight` / `Colors.successDark` for `1800ms`; copies `profile.phone` if available, else `profile.address`).
   - **Action Tile Spec (each item):**
     - Wrapped in `ScalePressable` (`pressedScale={0.93}`, `haptic="selection"`).
     - Icon container: `46×46`, `borderRadius: 14`, `borderCurve: 'continuous'`, `backgroundColor: accentLight`, `borderWidth: 1`, `borderColor: accentBorder`, centered `Ionicons size={20} color={accentColor}`.
     - Label beneath: `11px` (`Typography.sizes.xxs`), `Typography.weights.semibold`, `Colors.textSecondary`, `marginTop: 5`, `numberOfLines={1}`.
     - Minimum horizontal touch width `64px` so every action is effortless to tap.

6. **Compact Footer Meta + Single Primary Pill CTA:**
   - **Compact Meta Strip** (if `profile.phone` or `profile.address` exists):
     - Subtle top hairline (`borderTopWidth: 1`, `borderTopColor: Colors.divider`, `marginTop: Spacing.lg`, `paddingTop: Spacing.md`).
     - Compact single-column or inline icon + text rows (`12px` `Colors.textSecondary`, `numberOfLines={1}`) showing phone number and/or service area/address. Tapping either row copies that value with subtle `"Copied"` pill feedback.
   - **Primary Pill CTA** (if `onViewFullProfile` is provided):
     - Single full-width `<Button title="View Full Profile" variant="primary" shape="pill" size="md" accentScheme={accentScheme} fullWidth onPress={onViewFullProfile} />` with `marginTop: Spacing.md`.
     - If `onViewFullProfile` is omitted, omit the bottom button (the top-right `X`, backdrop tap, and swipe-down gesture handle dismissal cleanly without redundant `"Close"` button clutter).

### 1.3 Animation & Gesture Spec (Expo Go Safe)
- **Driver:** Pure RN `Animated` with `useNativeDriver: USE_NATIVE_DRIVER`.
- **Entry Animation (on `visible: true`):**
  - Backdrop opacity: `Animated.timing` `0 → 1` (`MotionDuration.normal` = `220ms`).
  - Card scale: `Animated.spring` `0.92 → 1` (`stiffness: 320, damping: 24, mass: 0.8`).
  - Card translateY: `Animated.spring` `28 → 0` (same spring config).
  - Card opacity: `Animated.timing` `0 → 1` (`160ms`).
  - Trigger `hapticSelection()` on open.
- **Internal Stagger:** Wrap the identity block, action bar, and footer meta in `<StaggerReveal index={0 | 1 | 2} delayStep={35} translateY={8} duration={220}>` so content glides in with cohesive polish.
- **Exit Animation (on dismiss):**
  - Parallel `Animated.timing` (`MotionDuration.fast` = `140ms`): `backdropOpacity → 0`, `cardOpacity → 0`, `cardScale → 0.94`, `cardTranslateY → 24`, then call `onClose()`.
- **Swipe-Down Dismiss:** Optional lightweight `PanResponder` on the mini-banner / top area: drag downward (`dy > 0`) translates card down; releasing past `dy > 80 || vy > 0.6` triggers animated close, otherwise springs back to `0`.
- **Reduced Motion:** When `useReducedMotion()` is `true`, skip scale/translate springs and perform a crisp `100ms` opacity fade.

---

## 2. Compact 4-Column Service Categories Launcher

**Target File:** `src/app/(seeker)/index.tsx`  
**UX Benchmarks:** Grab, Gojek, GCash, and Uber 4-column utility service launchers.

### 2.1 Problem Being Solved
The current 2×2 full-tint pastel category cards take ~260–280px of vertical space on the Seeker Home screen, pushing the **Top-Rated Workers** carousel far below the fold. Switching to a **single compact 4-column bento launcher** cuts vertical height roughly in half (~118–132px total) while making all 4 primary trades scannable in one glance.

### 2.2 Layout & Visual Spec
- **Outer Container:** Single crisp white bento card:
  - `backgroundColor: Colors.surface` (`#FFFFFF`)
  - `borderRadius: BorderRadius.bento` (`20`), `borderCurve: 'continuous'`
  - `borderWidth: 1`, `borderColor: Colors.bentoBorder` (`#E6EAF2`)
  - `paddingVertical: Spacing.md` (`12`), `paddingHorizontal: Spacing.xs` (`4`)
  - `Shadows.card`
- **4-Column Grid Row:**
  - `flexDirection: 'row'`, `flexWrap: 'wrap'`, `alignItems: 'flex-start'`.
  - Each category cell: `width: '25%'`, `alignItems: 'center'`, `paddingHorizontal: 4`, `paddingVertical: Spacing.xs`.
  - If more than 4 categories ever exist from Supabase, they wrap cleanly into a second 4-column row with `rowGap: Spacing.md`.
- **50×50 Rounded-Square Soft-Tinted Icon Badge:**
  - Dimensions: `width: 50`, `height: 50`, `borderRadius: 14` (`BorderRadius.lg`), `borderCurve: 'continuous'`.
  - Colors: Reuse existing `getCategoryV3Style(cat.name)`:
    - `backgroundColor: tint.bg`
    - `borderWidth: 1`, `borderColor: tint.border`
    - Centered `<Ionicons name={iconName} size={23} color={tint.fg} />`
- **Short Centered Label (up to 2 lines):**
  - Use concise display labels when matching standard trades (helper `getShortCategoryLabel(name)`):
    - Plumbing → `"Plumbing"`
    - Electrical → `"Electrical"`
    - Carpentry → `"Carpentry"`
    - Appliance / Appliances → `"Appliances"`
    - Fallback → `cat.name`
  - Typography: `fontSize: Typography.sizes.xs` (`12`), `fontWeight: Typography.weights.semibold`, `color: Colors.textPrimary`, `textAlign: 'center'`, `lineHeight: 15`, `marginTop: 7`, `numberOfLines={2}`.
- **Subtle Count Chip (ZERO `"Pro"` / `"Pros"` Wording!):**
  - Render a compact, low-noise pill directly below the label (`marginTop: 4`):
    - Background: `Colors.bentoSubtle` (`#F8FAFC`) or `tint.bg` at subtle opacity, `borderRadius: BorderRadius.full`, `paddingHorizontal: 6`, `paddingVertical: 2`.
    - Text: `fontSize: 10`, `fontWeight: Typography.weights.semibold`, `color: Colors.textTertiary` (or `tint.fg`), `fontVariant: ['tabular-nums']`.
    - Copy rule:
      - `count === 0` → `"Available"` (or `"Tinago"`)
      - `count === 1` → `"1 worker"`
      - `count > 1` → `"{count} workers"`
    - **STRICT COPY RULE:** Never use `"Pro"`, `"Pros"`, or `"Verified Pro"` anywhere in the launcher or counts.
- **Interaction & Motion:**
  - Wrap each cell's interactive content in `<ScalePressable pressedScale={0.94} haptic="selection" onPress={() => handleCategoryPress(cat)}>`.
  - Wrap the single white launcher card in `<StaggerReveal index={2}>` (so the whole launcher enters cleanly without 4 desynchronized cell jumps).
- **Synchronized 4-Column Skeleton Loader (`loadingCategories === true`):**
  - Render the exact same white bento card with 4 equal `25%` columns, each containing:
    - `<SkeletonBox width={50} height={50} borderRadius={14} />`
    - `<SkeletonBox width={52} height={11} borderRadius={4} style={{ marginTop: 8 }} />`
    - `<SkeletonBox width={38} height={10} borderRadius={999} style={{ marginTop: 5 }} />`
  - Prevents Cumulative Layout Shift (CLS) on load.

---

## 3. Dedicated `Edit Profile` Screens (Seeker & Worker)

**Target Files:**
- `src/app/(seeker)/edit-profile.tsx` (new screen, Cobalt `accentScheme="seeker"`)
- `src/app/(worker)/edit-profile.tsx` (new screen, Emerald `accentScheme="worker"`)
- Route hiding in `src/app/(seeker)/_layout.tsx` and `src/app/(worker)/_layout.tsx` (`href: null`)
- Entry point wiring in `src/app/(seeker)/profile.tsx` and `src/app/(worker)/profile.tsx`

**UX Benchmarks:** Instagram (centered avatar + `"Change Photo"` top anchor), Airbnb (grouped trust sections with clear microcopy), Grab (clean sticky bottom save bar + dirty-state guard).

### 3.1 Navigation & Routing Architecture
- Register `edit-profile` in both `(seeker)/_layout.tsx` and `(worker)/_layout.tsx` as a hidden tab screen (`options={{ href: null }}`) so it never appears in the floating bottom tab bar or worker dock.
- On `(seeker)/profile.tsx`:
  - Tapping the `"Personal Information"` row (or hero contact meta / `"Edit Profile"` button) navigates via `router.push('/(seeker)/edit-profile')` instead of opening the cramped `FormBottomSheet`.
  - Keep avatar quick-tap on `profile.tsx` working or also route to `edit-profile` — both screens support changing the profile photo seamlessly.
- On `(worker)/profile.tsx`:
  - Tapping `"Edit Profile"` / `"Personal Details"` / `"Worker Profile"` navigates via `router.push('/(worker)/edit-profile')`, consolidating personal details + technician bio/experience/service area/availability into one clean, dedicated full-screen editor (replacing the old nested `FormBottomSheet` + full-screen `Modal`).

### 3.2 Shared Screen Anatomy (Both Seeker & Worker)

```text
+---------------------------------------------------+
| [←]            Edit Profile                       |  <- Full-screen Header (backButtonStyle="circle", showBorder)
+---------------------------------------------------+
|                   ( Avatar xl )                   |  <- Centered Avatar (84px ring) + Camera badge
|                   Change Photo                    |  <- Tappable accent pill/text link -> Photo Picker Sheet
+---------------------------------------------------+
|  PERSONAL INFORMATION                             |  <- Uppercase 11px section eyebrow
|  +---------------------------------------------+  |
|  | Full Name       [ Juan Dela Cruz          ] |  |  <- Grouped white Card with TextInput (surface="subtle")
|  | Age             [ 28                      ] |  |
|  | Mobile Number   [ 0917 123 4567           ] |  |  <- Helper microcopy: "Used for job coordination"
|  +---------------------------------------------+  |
|                                                   |
|  [Worker Only] TECHNICIAN PROFILE                 |
|  +---------------------------------------------+  |
|  | Bio             [ Multiline + char count  ] |  |
|  | Experience (yrs)[ 5                       ] |  |
|  | Service Area    [ Barangay Tinago, Cebu   ] |  |
|  | Availability    [ Available ] [ Busy ] [Off]|  |  <- Emerald segmented pills (locked if unverified)
|  +---------------------------------------------+  |
|                                                   |
|  ACCOUNT (READ-ONLY)                              |
|  +---------------------------------------------+  |
|  | Username        @juandelacruz               |  |  <- Subtle read-only rows with lock icon
|  | Email           juan@example.com            |  |
|  +---------------------------------------------+  |
+---------------------------------------------------+
|  [             Save Changes                 ]     |  <- Sticky SafeArea bottom footer (dirty-state gated)
+---------------------------------------------------+
```

### 3.3 Detailed Component & Interaction Spec

1. **Top Bar (`<Header />`):**
   - `title="Edit Profile"`
   - `backButtonStyle="circle"`
   - `showBorder`
   - `onBack`: Checks `isDirty`. If `false`, calls `router.back()`. If `true`, opens `<ConfirmBottomSheet>` (`title="Discard unsaved changes?"`, `subtitle="Your edits have not been saved yet."`, `confirmLabel="Discard"`, `confirmVariant="danger"`, `cancelLabel="Keep Editing"`).
   - Safe-area top padding via `SafeAreaView edges={['top']}` (matching `Colors.surface` header bg).

2. **Centered Avatar & `"Change Photo"` Block:**
   - Centered vertically inside top of `ScrollView` (`paddingTop: Spacing.xl`, `paddingBottom: Spacing.lg`, `alignItems: 'center'`).
   - Avatar container: `<Avatar size="xl" name={displayName} source={avatarSource} />` inside a crisp ring (`borderWidth: 2`, `borderColor: accentBorder`, `padding: 3`, `borderRadius: BorderRadius.full`), with an overlaid `28×28` camera badge (`backgroundColor: accentColor`) at bottom-right.
   - Show an `ActivityIndicator` overlay while `uploadingAvatar === true`.
   - Below avatar (`marginTop: Spacing.sm`): Pressable `"Change Photo"` text button (`Typography.sizes.sm`, `Typography.weights.semibold`, `color: accentColor`, `hitSlop={10}`).
   - Tapping either avatar or `"Change Photo"` opens the existing `FormBottomSheet` photo picker (`Take Photo` on native, `Choose from Gallery`, `Remove Photo` if `profile?.avatar_url` exists) using `uploadProfileAvatar` / `updateProfile(user.id, { avatar_url: null })` + `refreshProfile()`.

3. **Grouped Form Sections:**
   - Background canvas:
     - **Seeker:** `Colors.background` (`#F4F7FB`)
     - **Worker:** `WorkerTheme.canvas` (`#F1F5F9`)
   - Section labels: `11px` uppercase semibold `Colors.textTertiary`, `letterSpacing: 0.6`, `marginBottom: Spacing.xs`, `marginLeft: Spacing.xs`.
   - Group container: `<Card variant="grouped" padding="lg">` (`Colors.surface`, `borderRadius: BorderRadius.xl` on Seeker / `WorkerTheme.radiusCard` on Worker, `borderColor: Colors.bentoBorder` / `WorkerTheme.border`).
   - **Seeker Fields (`(seeker)/edit-profile.tsx`):**
     - `Full Name` (`autoCapitalize="words"`, required, min 2 chars)
     - `Age` (`keyboardType="numeric"`, `maxLength={3}`, validated with `validateAge`)
     - `Contact Phone Number` (`keyboardType="phone-pad"`, validated with `validatePhoneNumber`, helper text: `"Workers use this number to coordinate arrival."`)
     - Read-only `Account` card: `@username` and `email` with subtle `lock-closed-outline` icon so the user has full account visibility without confusion.
   - **Worker Fields (`(worker)/edit-profile.tsx`):**
     - **Section 1 — Personal Details:** `Full Name`, `Age`, `Contact Phone Number` (same validators as Seeker).
     - **Section 2 — Technician Profile:**
       - `Short Bio` (`multiline`, `numberOfLines={3}`, `maxLength={240}`, live character counter `"{bio.length}/240"` aligned top-right of label).
       - `Years of Experience` (`keyboardType="numeric"`, `maxLength={2}`, validated with `validateExperienceYears`).
       - `Service Area` (`placeholder="e.g. Barangay Tinago, Cebu City"`).
       - `Availability Status`: 3-option horizontal pill selector (`Available`, `Busy`, `Offline`) styled with `WorkerTheme.accent` / `WorkerTheme.accentLight` / `WorkerTheme.accentBorder`. If `workerProfile?.verification_status !== 'verified'`, display disabled state with inline microcopy `"Available once Barangay Admin verifies your documents."`
     - **Section 3 — Account (Read-Only):** `@username` and `email`.
   - **Inline Validation Banner:** If submission fails, display a crisp `Colors.errorLight` / `Colors.errorBorder` banner above the form (or inline per-field `error` prop on `TextInput`).

4. **Sticky Bottom `Save Changes` Footer:**
   - Wrapped in `<KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>`.
   - Footer bar sits *outside* the `ScrollView` at the bottom of the screen:
     - `backgroundColor: Colors.surface`
     - `borderTopWidth: 1`, `borderTopColor: Colors.divider`
     - `paddingHorizontal: Spacing.lg`, `paddingTop: Spacing.md`
     - `paddingBottom: Math.max(insets.bottom + Spacing.sm, Spacing.lg)`
     - `Shadows.subtle`
   - Primary button:
     - **Seeker:** `<Button title="Save Changes" variant="primary" shape="pill" size="lg" accentScheme="seeker" fullWidth loading={saving} disabled={!isDirty || saving} onPress={handleSave} />` (Cobalt `#2563EB`)
     - **Worker:** `<Button title="Save Changes" variant="primary" shape="pill" size="lg" accentScheme="worker" fullWidth loading={saving} disabled={!isDirty || saving} onPress={handleSave} />` (Emerald `#059669`)
   - **Smart Dirty-State Tracking (`isDirty`):**
     - Compare trimmed current inputs against the initial loaded snapshot (`profile` + `workerProfile`).
     - Button stays disabled until at least one field changes.
     - On successful save: call `refreshProfile()`, trigger `hapticSuccess()`, show `<ToastBanner tone="success" message="Profile updated" />`, and after a brief beat (`600ms`) or immediately navigate `router.back()` (or reset baseline snapshot so `isDirty` returns to `false`).

---

## 4. Handoff Checklist for Implementers

### Subagent 3 (`QuickProfileSheet` + Seeker Home Categories)
- [ ] Refactor `src/components/QuickProfileSheet.tsx` into the floating modal card with `height: 76` dark mini-banner (zero circles/orbs), overlapping `Avatar size="xl"` with white ring, centered identity + inline pills, box-free 2-line bio, horizontal icon-action bar (`Call`, `Message`, `Directions`, `Copy`), compact footer meta, single primary pill CTA, and Expo Go-safe spring/fade + `StaggerReveal`.
- [ ] Refactor the Service Categories section in `src/app/(seeker)/index.tsx` into a single white bento card with 4 equal columns (`25%`), `50×50` rounded-square soft-tinted icon badges, short 2-line centered labels (`Plumbing`, `Electrical`, `Carpentry`, `Appliances`), subtle count chip with zero `"Pro"` wording, and matching 4-column skeleton loader.

### Subagent 4 (Dedicated Edit Profile Screens)
- [ ] Create `src/app/(seeker)/edit-profile.tsx` (Cobalt `accentScheme="seeker"`) and hide from tab bar (`href: null`) in `src/app/(seeker)/_layout.tsx`.
- [ ] Create `src/app/(worker)/edit-profile.tsx` (Emerald `accentScheme="worker"`, `WorkerTheme.canvas`) and hide from dock (`href: null`) in `src/app/(worker)/_layout.tsx`.
- [ ] Wire `(seeker)/profile.tsx` and `(worker)/profile.tsx` to push to their respective `edit-profile` routes, keeping photo upload, unsaved-change exit guard, and dirty-state sticky `Save Changes` footer working smoothly.
- [ ] Verify `npx tsc --noEmit` and `npx expo lint` pass with zero errors.
