# FixMo V3.6 Polish Brief — User Feedback Implementation Spec

**Branch:** `redesign/fixmo-v3`  
**Scope:** Targeted visual, layout, and UX polish addressing 5 direct user review points from V3.5 screenshots.  
**Rule:** Preserve all existing Supabase services, hooks, navigation routes, and business logic. Only update UI/layout/theme tokens and view structure as specified below.

---

## 1. Global Purge: Remove All Unblurred Cartoon Circles

Unblurred semi-transparent circular `View`s look like hard-edged cartoon circles on mobile and web. Remove every instance:

- **`src/components/AtmosphericHeader.tsx`**:
  - Remove `orbTopRight` and `orbBottomLeft` `View`s and styles (lines 107–116, 176–192), plus `orbPrimary` / `orbSecondary` entries in `TONE_PALETTE`.
  - Keep the curved dark-navy header clean and crisp (solid `palette.base` with an optional subtle flat/low-contrast top wash or no curved mid-band circle). Zero circular `View`s.
- **`src/app/(seeker)/index.tsx`**:
  - Remove `<View style={styles.aiBentoGlow} pointerEvents="none" />` (line 405) and `styles.aiBentoGlow` (lines 886–894) on the AI Damage Scan card.
- **`src/components/AuthScreen.tsx`**:
  - Remove `welcomeOrbCobalt`, `welcomeOrbEmerald`, and `welcomeMidWash` completely (see Section 4).

---

## 2. Worker Bottom Navigation Bar — Restore Elevated White Floating Pill

**Files:** `src/constants/theme.ts`, `src/app/(worker)/_layout.tsx`

Users dislike the dark black (`#0F172A`) bottom tab bar. Restore the clean, elevated **white floating pill tab bar** matching Seeker's geometry, with a **crisp emerald active pill tint** for Worker identity:

- **Update `WorkerTheme` dock tokens (`src/constants/theme.ts`):**
  - `dockBg`: `'#FFFFFF'` (was `'#0F172A'`)
  - `dockBorder`: `'#DCE3EE'` (crisp hairline border)
  - `dockActiveBg`: `'#ECFDF5'` (`WorkerTheme.accentLight`)
  - `dockActiveBorder`: `'#A7F3D0'` (`WorkerTheme.accentBorder`)
  - `dockActiveTint`: `'#059669'` (`WorkerTheme.accent`)
  - `dockInactiveTint`: `'#475467'` (`Colors.textSecondary`)
- **Update `src/app/(worker)/_layout.tsx`:**
  - `pillBar`: `backgroundColor: Colors.surface`, `borderColor: WorkerTheme.border`, `borderRadius: BorderRadius.tabPill` (`28`), `...Shadows.floating`.
  - `iconPill` & `iconPillActiveBg`: `borderRadius: BorderRadius.full` (crisp pill matching Seeker) using `WorkerTheme.dockActiveBg` and `WorkerTheme.dockActiveBorder`.
  - `tabBadge`: `borderColor: Colors.surface` (clean white cutout ring around red unread badge).
  - Verify `WorkerTheme.dockActiveTint` is not relied on for dark backgrounds elsewhere (e.g. `src/app/(worker)/request-details.tsx` line 683 uses `WorkerTheme.dockActiveTint` on a dark floating directions pill — keep that icon bright emerald `#34D399` or `WorkerTheme.accentBright` if `dockActiveTint` changes to `#059669`!).

---

## 3. Upper Section Differentiation (Seeker vs Worker)

### A. Seeker Home Upper (`src/app/(seeker)/index.tsx`)
- Keep the clean **dark-navy curved discovery hero** (`AtmosphericHeader tone="navy"`, zero cartoon circles) with greeting, Barangay Tinago pill, avatar/bell actions, and the **floating white Search Bar + AI Scan camera button** in `overlapSlot`.

### B. Worker Dashboard Upper (`src/app/(worker)/index.tsx`)
Replace the dark full-bleed `AtmosphericHeader` with a completely distinct **Bright Operational Top Bar + Inset Dark-Slate Live Duty Hero Card**:

1. **Bright Operational Top Bar** (on `WorkerTheme.canvas` `#F1F5F9`, `<StatusBar style="dark" />`, top safe-area padding via `useSafeAreaInsets()`):
   - **Left:** Pressable Worker `Avatar` (`size="md"`, `isVerified`) + Worker Name (`Colors.textPrimary`, bold) + location subtitle (`location-outline` + `workerProfile?.service_area || 'Barangay Tinago'`, `Colors.textSecondary`).
   - **Right:** Sleek **white circular Notification Bell button** (`42×42`, `backgroundColor: Colors.surface`, `borderWidth: 1`, `borderColor: WorkerTheme.border`, `...Shadows.subtle`, `notifications-outline` in `Colors.textPrimary`, red unread badge with white border).
2. **Inset Dark-Slate Live Duty Hero Card** (`marginHorizontal: Spacing.lg`, `backgroundColor: '#0F172A'`, `borderRadius: BorderRadius.bento`, `padding: Spacing.lg`, `...Shadows.elevated`, zero cartoon circles):
   - **Top Row:** Live `PulseBeacon` (`tone={isAvailable ? 'success' : 'error'}`, `size={9}`, `active={isAvailable}`) + Title (`Online — Accepting Jobs` / `Offline — Paused` in white) + Subtitle (`Dispatch live • Visible in Barangay Tinago` in `#94A3B8`) + `ScalePressable` toggle button (`Go Offline` / `Go Online`, crisp emerald pill when online / muted slate pill when offline).
   - **Hairline Divider:** `1px` `rgba(255, 255, 255, 0.10)` vertical margin `Spacing.md`.
   - **Metadata Row (inside the card):**
     - Verified status pill (`Verified Worker` / `Pending Review` / `Action Needed` / `Suspended`) with `shield-checkmark` / `time-outline`.
     - Rating pill (`★ 4.9 (12)` or `New Worker`) with `star` icon in `Colors.warning`.
   - Render `availabilityError` cleanly below the dark card if present.

### C. Worker Profile Upper (`src/app/(worker)/profile.tsx`)
Mirror the Worker Dashboard's bright-top + inset dark-card visual language:

1. **Bright Top Bar** (on `WorkerTheme.canvas`, `<StatusBar style="dark" />`, safe-area top inset):
   - Clean operational header title (`Worker Profile` + subtle subtitle `Barangay Tinago Technician ID`).
2. **Inset Dark-Slate Technician ID Hero Card** (`marginHorizontal: Spacing.lg`, `backgroundColor: '#0F172A'`, `borderRadius: BorderRadius.bento`, `padding: Spacing.lg`, `...Shadows.elevated`, zero cartoon circles):
   - Editable `Avatar` (`size="xl"`) + camera edit badge, Display Name, `@username • X yrs exp`, Verification `StatusBadge`, and email.
3. **3-Tile Metrics Strip (`Rating`, `Jobs Done`, `Docs`)**:
   - Place cleanly below the inset hero card (`marginTop: Spacing.md`, `paddingHorizontal: Spacing.lg`) as crisp white bento tiles without negative-margin overlap hacks.

---

## 4. Minimalist Welcome, Login & Sign Up (`src/components/AuthScreen.tsx`)

Restore the **previous minimalist V2 layout** (`git show redesign/fixmo-v2:src/components/AuthScreen.tsx`) with subtle V3 micro-interactions ONLY:

- **Welcome Screen (`step === 'welcome'`):**
  - Clean dark navy backdrop (`Colors.heroDark` `#0B1528`), **zero cartoon circles**, **zero 3 heavy feature boxes** (`WELCOME_HIGHLIGHTS` removed).
  - Centered FixMo logo/wordmark, Barangay Tinago subtitle, and subtle minimalist skyline silhouette.
  - Crisp white bottom card with **Log In** and **Sign Up** buttons (**zero trailing arrow icons** on buttons).
- **Options, Email Login & Email Sign Up Screens:**
  - Clean, crisp white screens (`Colors.surface` / `Colors.background`) with simple top back chevron, minimalist title/subtitle, clean inputs, and primary CTAs (**zero dark `AtmosphericHeader` banners**, **zero trailing arrows**).
- **Keep Only Subtle Micro-Interactions:**
  - Wrap primary/secondary CTAs with `ScalePressable` (or tactile press feedback).
  - Use subtle `StaggerReveal` on step content entrance.
  - Ensure `KeyboardAvoidingView` uses `behavior={Platform.OS === 'ios' ? 'padding' : 'height'}` so Android keyboard never overlaps inputs/CTAs.

---

## 5. DraggableMapSheet — Remove `Full Map` Pill & Float Edge Expand Button

**File:** `src/components/DraggableMapSheet.tsx`

- **Remove `Full Map` / `Show Details` pill from `handleBarRow`:**
  - Delete `handleSpacer`, `togglePillWrap`, `togglePill`, `togglePillText`, and related styles.
  - Center **ONLY** the clean drag handle bar (`handleBar`) inside `handleBarRow` (keep `handleTouchTarget` with `onPress={handleCycleDetent}` for tap accessibility). This eliminates the awkward pill sitting right above the `Accepted` `StatusBadge` in `headerContent`.
- **Add Floating Circular Map-Expand Icon Button on the Map's Right Edge:**
  - Render directly inside `styles.root` (sibling to `topOverlay`, above `mapContent`):
    - Position: `position: 'absolute'`, `top: insets.top + 62`, `right: 16`, `zIndex: 15`.
    - Appearance: `42×42` circular white button (`backgroundColor: Colors.surface`, `borderWidth: 1`, `borderColor: Colors.border`, `borderRadius: 21`, `...Shadows.floating`).
    - Icon: `Ionicons` `name={isCollapsed ? 'contract-outline' : 'expand-outline'}` (`size={20}`, `color={isWorker ? WorkerTheme.accent : Colors.textPrimary}`).
    - Action: `onPress={handleTogglePill}` (toggles between `'collapsed'` full-map view and `'mid'` details view).
    - Accessibility: `accessibilityRole="button"`, `accessibilityLabel={isCollapsed ? 'Show job details' : 'Expand full map'}`.

---

## 6. Element Fit & Scroll Clearance

Ensure no Active Job card or bottom-most list item clips behind the floating pill tab bar on Android, iOS, or Web:

- **Worker Tabs** (`src/app/(worker)/index.tsx`, `profile.tsx`, `requests.tsx`, `messages.tsx`):
  - Set `ScrollView` / `FlatList` `contentContainerStyle` bottom padding to **`bottomClearance + 28`** (or `tabClearance + 28`).
- **Seeker Tabs** (`src/app/(seeker)/index.tsx`, `requests.tsx`, `messages.tsx`, `profile.tsx`, `search.tsx`):
  - Verify and align `contentContainerStyle` bottom padding to **`bottomClearance + 28`** (or `tabClearance + 28`).

---

## Subagent Ownership Split

| Subagent | Owned Files | Deliverable |
| :--- | :--- | :--- |
| **Subagent 2** | `src/components/AtmosphericHeader.tsx`, `src/components/DraggableMapSheet.tsx`, `src/components/AuthScreen.tsx`, `src/constants/theme.ts` | Purge cartoon circles in `AtmosphericHeader`; remove `Full Map` pill & add floating edge `expand-outline`/`contract-outline` button in `DraggableMapSheet`; restore V2 minimalist `AuthScreen` + micro-interactions & Android KAV `'height'`; update `WorkerTheme` dock tokens to white + emerald. |
| **Subagent 3** | `src/app/(worker)/_layout.tsx`, `src/app/(worker)/index.tsx`, `src/app/(worker)/profile.tsx`, `src/app/(worker)/requests.tsx`, `src/app/(worker)/messages.tsx`, `src/app/(worker)/request-details.tsx` | Restore elevated white floating pill tab bar with emerald active tint; implement Bright Top Bar + Inset Dark-Slate Live Duty Hero Card on Dashboard & matching Technician ID Hero Card on Profile; fix `dockActiveTint` usage on dark directions pill in `request-details.tsx`; apply `+ 28` bottom clearance across Worker tabs. |
| **Subagent 4** | `src/app/(seeker)/index.tsx`, `src/app/(seeker)/requests.tsx`, `src/app/(seeker)/messages.tsx`, `src/app/(seeker)/profile.tsx`, `src/app/(seeker)/search.tsx` + Verification (`npx tsc --noEmit`, `npx expo lint`) | Remove `aiBentoGlow` cartoon circle from Seeker Home; verify clean curved navy discovery hero + floating search bar; align `+ 28` bottom clearance across Seeker tabs; run full typecheck & lint. |
