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
  subtitle="Trusted neighborhood repair pros nearby"
  rightAction={<Avatar name="Juan" size="md" />}
  overlapSlot={
    <ScalePressable onPress={onSearch} haptic="selection" contentStyle={styles.searchBridge}>
      {/* Floating search bar or 3-tile profile stats strip */}
    </ScalePressable>
  }
/>
```
- **Props:** `title?`, `subtitle?`, `eyebrow?`, `rightAction?`, `children?`, `overlapSlot?`, `tone?: 'navy' | 'indigo' | 'emerald'`, `includeTopInset?: boolean` (default `true`), `roundedBottom?: boolean` (default `true`), `style?`.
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
