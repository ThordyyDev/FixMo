# FixMo V3 Design System — API & Usage Guide

**Branch:** `redesign/fixmo-v3`  
**Theme:** Expressive Atmospheric Bento Utility (100% additive over V2 Civic Precision)  
**Runtime:** Expo SDK 58 · React Native 0.88.1 · Pure RN `Animated` + `USE_NATIVE_DRIVER` (Expo Go Android/iOS + Web safe, zero extra native dependencies).

---

## 1. New V3 Theme Tokens (`@/constants/theme`)

All V2 tokens remain untouched for 100% compatibility with `AuthScreen.tsx` and `(admin)/verifications.tsx`.

### Atmospheric Header & Glow Orbs (`Colors`)
| Token | Value | Usage |
| --- | --- | --- |
| `heroNavy` | `#0B1528` | Base dark header background |
| `heroIndigo` | `#132342` | Mid atmospheric wash layer |
| `heroSlate` | `#1B2F59` | Highlighted dark surface / indigo tone layer |
| `heroSurface` | `rgba(255, 255, 255, 0.08)` | Translucent pill / stat chip on dark headers |
| `heroSurfaceHover` | `rgba(255, 255, 255, 0.14)` | Pressed state on dark header pills |
| `heroBorder` | `rgba(255, 255, 255, 0.14)` | 1px glass edge on dark chips |
| `heroTextMuted` | `#94A3B8` | Subtitle / muted text on dark navy |
| `heroTextSubtle` | `#CBD5E1` | Eyebrow / badge text on dark navy |
| `orbCobalt` / `orbSky` / `orbIndigo` / `orbEmerald` | Translucent RGBA | Soft radial-style glow orbs inside `AtmosphericHeader` |

### Bento Surfaces & Trade Accents (`Colors`, `BorderRadius`, `Shadows`)
- **Bento surfaces:** `Colors.bentoBase` (`#FFFFFF`), `Colors.bentoSubtle` (`#F8FAFC`), `Colors.bentoTinted` (`#F1F5FE`), `Colors.bentoBorder` (`#E6EAF2`), `Colors.bentoBorderActive` (`#BFDBFE`).
- **Trade category tints (`Bg` / `Border` / `Text`):**
  - `categoryPlumbingBg` / `categoryPlumbingBorder` / `categoryPlumbingText`
  - `categoryElectricalBg` / `categoryElectricalBorder` / `categoryElectricalText`
  - `categoryCarpentryBg` / `categoryCarpentryBorder` / `categoryCarpentryText`
  - `categoryApplianceBg` / `categoryApplianceBorder` / `categoryApplianceText`
  - `categoryGeneralBg` / `categoryGeneralBorder` / `categoryGeneralText`
- **Radii:** `BorderRadius.bento` (`20`), `BorderRadius.hero` (`28`).
- **Shadows:** `Shadows.glowAccent` (cobalt glow shadow for primary FAB / spotlight CTAs).

---

## 2. New V3 Motion Presets (`@/constants/motion`)

- `USE_NATIVE_DRIVER` (`Platform.OS !== 'web'`) — always pass to `Animated.*`.
- `MotionSpring.tabIndicator` (`{ stiffness: 360, damping: 28, mass: 0.75 }`)
- `MotionStagger` (`delayStep: 45`, `maxDelay: 270`, `translateY: 12`, `duration: 280`)
- `MotionPulse` (`duration: 1800`, `pause: 300`, `minScale: 1`, `maxScale: 1.9`, `startOpacity: 0.55`, `endOpacity: 0`)
- `MotionProgress` (`fillDuration: 360`, `mountDelay: 60`)
- `MotionScalePress` (`pressedScale: 0.96`, `cardPressedScale: 0.98`, `fabPressedScale: 0.92`)

---

## 3. V3 Component Primitives (`@/components`)

Every primitive automatically respects `useReducedMotion()` and runs exclusively on `USE_NATIVE_DRIVER`.

### `AtmosphericHeader`
```tsx
import { AtmosphericHeader, PulseBeacon, ScalePressable } from '@/components';

<AtmosphericHeader
  tone="navy" // 'navy' | 'indigo' | 'emerald'
  eyebrow={
    <View style={styles.locationPill}>
      <PulseBeacon tone="success" size={7} />
      <Text style={styles.locationText}>Barangay Tinago, Cebu</Text>
    </View>
  }
  title="Kumusta, Juan"
  subtitle="Trusted neighborhood repair workers nearby"
  rightAction={<Avatar name="Juan" size="md" />}
  overlapSlot={
    <ScalePressable onPress={onSearch} haptic="selection" contentStyle={styles.searchBridge}>
      {/* Floating search bar or 3-tile profile stats strip */}
    </ScalePressable>
  }
/>
```
- **Props:** `title?`, `subtitle?`, `eyebrow?`, `rightAction?`, `children?`, `overlapSlot?`, `tone?: 'navy' | 'indigo' | 'emerald' | 'carbon'`, `includeTopInset?: boolean` (default `true`), `roundedBottom?: boolean` (default `true`), `style?`.
- **`tone="carbon"` (V3.5 Worker Field Dispatch):** Uses `WorkerTheme.headerBg` (`#0B1220`), `WorkerTheme.headerLayer` (`#111C30`), emerald + subtle slate-cyan orbs, and a sharper `BorderRadius.bento` (`20px`) bottom curve.
- Note: When placing `AtmosphericHeader` at the top of a screen inside `ScreenContainer`, pass `edges={[]}` or `edges={['bottom']}` on `ScreenContainer` (or set `includeTopInset={false}` if `ScreenContainer` already applies top safe area) so top safe-area padding is never double-applied!

### `StaggerReveal`
```tsx
<StaggerReveal index={idx} delayStep={45} initialDelay={0}>
  <BentoTile />
</StaggerReveal>
```
- **Props:** `children`, `index?: number`, `delayStep?: number`, `initialDelay?: number`, `translateY?: number`, `duration?: number`, `style?`.

### `PulseBeacon`
```tsx
<PulseBeacon tone="success" size={8} active={isAvailable} />
```
- **Props:** `tone?: 'success' | 'accent' | 'warning' | 'error'`, `color?: string`, `size?: number` (default `8`), `active?: boolean` (default `true`), `accessibilityLabel?: string`, `style?`.

### `AnimatedProgressBar`
```tsx
<AnimatedProgressBar
  progress={uploadedDocs / 4}
  height={8}
  fillColor={uploadedDocs === 4 ? Colors.success : Colors.accent}
/>
```
- **Props:** `progress: number` (`0..1`, clamped), `height?: number` (default `8`), `fillColor?: string`, `trackColor?: string`, `duration?: number`, `accessibilityLabel?: string`, `style?`.

### `ScalePressable`
```tsx
<ScalePressable
  pressedScale={MotionScalePress.cardPressedScale}
  haptic="selection"
  onPress={handleTap}
  style={styles.gridCell}
  contentStyle={styles.bentoCard}
>
  {children}
</ScalePressable>
```
- **Props:** Extends `Omit<PressableProps, 'style'>` + `pressedScale?: number` (default `0.96`), `haptic?: 'none' | 'selection' | 'light'`, `style?` (outer `Animated.View`), `contentStyle?` (inner `Pressable`).

---

## 4. Profile Avatar Upload Service (`@/services`)

```ts
import { uploadProfileAvatar } from '@/services';

const { data, publicUrl, error } = await uploadProfileAvatar(user.id, pickedAssetUri);
```
- Automatically resizes to `400px` width JPEG (`compress: 0.72`) via `expo-image-manipulator`.
- Uploads cross-platform (`FormData` on native, `Blob` on web) to `diagnostic-photos` bucket at `${userId}/avatar_${Date.now()}.jpg`.
- Persists `avatar_url` via `updateProfile(userId, { avatar_url: publicUrl })` and returns `{ data: Profile | null, publicUrl: string | null, error: Error | null }`.
- To remove an avatar, call `updateProfile(user.id, { avatar_url: null })`.

---

## 5. Floating Pill Tab Bars & Safe-Area Clearance

Both `src/app/(seeker)/_layout.tsx` and `src/app/(worker)/_layout.tsx` now feature:
- Spring-animated active pill backgrounds (`MotionSpring.tabIndicator`) and tactile press scale (`MotionSpring.press`).
- Seeker center AI Scan FAB upgraded with `Shadows.glowAccent`, crisp inner highlight ring, and `MotionScalePress.fabPressedScale`.
- Exact V2 geometry preserved (`Layout.floatingTabBarHeight = 62`, `Layout.floatingTabFabOverhang = 24`), so `useFloatingTabClearance({ hasFabOverhang })` works out of the box with zero regressions.
- **V3.5 Worker Floating Dispatch Dock (`(worker)/_layout.tsx`):** Dark Carbon dock (`WorkerTheme.dockBg` `#0F172A`, `WorkerTheme.dockBorder`, emerald active pill `WorkerTheme.dockActiveBg` / `WorkerTheme.dockActiveBorder`, `#34D399` active icon/label, `#94A3B8` inactive icon/label, `BorderRadius.bento` pill bar).

---

## 6. V3.5 Additions: `WorkerTheme` & `DraggableMapSheet`

### `WorkerTheme` (`@/constants/theme`)
Dedicated Carbon-Slate + Emerald + Amber design tokens for all Worker Field Dispatch screens:

| Token | Value | Usage |
| --- | --- | --- |
| `headerBg` / `headerLayer` | `#0B1220` / `#111C30` | Carbon atmospheric header & dark cards |
| `canvas` / `surface` / `surfaceSubtle` | `#F1F5F9` / `#FFFFFF` / `#F8FAFC` | Cool slate screen canvas & crisp workbench cards |
| `border` / `borderStrong` | `#DCE3EE` / `#CBD5E1` | Higher-contrast card & section borders |
| `dockBg` / `dockBorder` | `#0F172A` / `rgba(255,255,255,0.10)` | Dark Carbon Floating Dispatch Dock |
| `dockActiveBg` / `dockActiveBorder` | `rgba(16,185,129,0.18)` / `rgba(16,185,129,0.40)` | Emerald active tab pill on dark dock |
| `dockActiveTint` / `dockInactiveTint` | `#34D399` / `#94A3B8` | Active/inactive icon & label tint on dock |
| `accent` / `accentBright` | `#059669` / `#10B981` | Primary worker dispatch CTA & online accent |
| `accentLight` / `accentBorder` | `#ECFDF5` / `#A7F3D0` | Soft emerald badge & status tint |
| `leadAccent` / `leadLight` / `leadBorder` | `#D97706` / `#FFFBEB` / `#FDE68A` | Pending / en-route / urgent lead callouts |
| `radiusCard` / `radiusTile` / `radiusPill` | `14` / `12` / `10` | Sharper workbench geometry |

### `DraggableMapSheet` (`@/components`)
Pure RN `Animated` + `PanResponder` 3-detent non-modal bottom sheet over a full-bleed interactive map (zero dimming scrim):

```tsx
import { DraggableMapSheet, MapSheetSnap } from '@/components';

<DraggableMapSheet
  variant="seeker" // 'seeker' | 'worker'
  initialSnap="mid" // 'collapsed' | 'mid' | 'expanded'
  onSnapChange={(snap: MapSheetSnap) => {}}
  mapContent={<TinagoMapView ... />}
  topOverlay={<FloatingBackAndStatusBar />}
  headerContent={<JobSummaryHeader />}
  footerContent={<StickyActionButtons />}
>
  {/* Scrollable job details, photos, timeline, etc. */}
</DraggableMapSheet>
```

- **Detents:**
  - `collapsed`: `132px + insets.bottom` visible peek bar (reveals ~82–85% of the live interactive map; hides `footerContent`).
  - `mid`: `Math.round(screenHeight * 0.52)` visible (default balanced state).
  - `expanded`: `Math.round(screenHeight * 0.84)` visible (full job inspection).
- **Gestures & Web/A11y Fallback:** `PanResponder` is attached strictly to the top handle + `headerContent` grab zone so inner `ScrollView` never conflicts. Includes a 1-tap `Full Map` / `Show Details` pill and tap-to-cycle grab handle.
- **Variants:** `variant="seeker"` uses `26px` rounded top corners with Cobalt pill accents; `variant="worker"` uses `18px` sharper top corners with `WorkerTheme` Emerald accents.

### Canonical Terminology (V3.5)
Never use `"Verified Pro"`, `"New Pro"`, or `"Tinago Pros"` in UI copy. Always use **`Verified Worker`**, **`New Worker`**, and **`Tinago Workers`** / **`Top-Rated Workers`**.
