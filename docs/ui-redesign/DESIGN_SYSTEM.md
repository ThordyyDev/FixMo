# FixMo V2 Design System — Direction A: "Civic Precision"

**Version:** 2.0  
**Status:** Active Foundation (`redesign/fixmo-v2`)  
**Platforms:** Expo Go (Android & iOS) + Expo Web (`react-native-web`)  
**Core Aesthetic:** Premium Modern Utility ("Civic Precision") — enriched with flat inline list rows and plain-language microcopy.

---

## 1. Design Philosophy

FixMo serves Barangay Tinago, Cebu City residents and verified skilled workers in real-world repair emergencies and daily home maintenance. Direction A — **Civic Precision** — prioritizes:

1. **Calm, High-Contrast Clarity:** Cool civic off-white canvas (`#F4F7FB`) with crisp pure-white elevated surfaces (`#FFFFFF`), deep charcoal ink (`#101828`), and restrained Civic Cobalt (`#2563EB`) reserved strictly for primary actions and active states.
2. **Flat Inline Rows Over Card Soup:** Inside request lists, job orders, and settings groups, use flat hairline-separated rows (`ListItem`, `Divider`) and inline metadata (`★ 4.9 • 50m away • Verified`) rather than nested gray boxes and competing pills.
3. **Plain-Language Microcopy:** Direct, neighborly, action-first labels ("Book Plumber", "On the Way", "Mark Complete") with zero jargon or redundant explanatory banners.
4. **Native-Feeling Restraint:** Continuous corner geometry (`borderCurve: 'continuous'`), critically damped spring motion (`MotionSpring`), subtle haptics (`haptics.ts`), and 100% Expo Go + Web reliability with zero native-only UI dependencies.

---

## 2. Semantic Color Tokens & WCAG AA Contrast

Defined in `src/constants/theme.ts` (`Colors`). All primary text/surface pairs meet or exceed WCAG 2.1 AA contrast (`>= 4.5:1` for body text, `>= 3:1` for large text and UI controls).

| Role | Token | Hex / Value | Usage & Contrast Notes |
| --- | --- | --- | --- |
| **Canvas** | `Colors.background` | `#F4F7FB` | Default screen background; gives crisp separation behind white cards/groups. |
| **Surface** | `Colors.surface` | `#FFFFFF` | Primary cards, bottom sheets, grouped list containers, headers. |
| **Surface Secondary** | `Colors.surfaceSecondary` | `#F1F3F5` | Subtle chips, icon wells, secondary buttons. |
| **Surface Muted** | `Colors.surfaceMuted` | `#EEF2F6` | Map placeholders, subtle skeleton/input tracks. |
| **Surface Hover** | `Colors.surfaceHover` | `#F8FAFC` | Pressed/hovered list row tint. |
| **Hero Dark** | `Colors.heroDark` | `#0B1528` | Deep civic navy for Auth hero, dark toasts, and high-contrast banners. |
| **Primary Ink** | `Colors.textPrimary` | `#101828` | Headings, primary copy (`17.7:1` on `#FFFFFF`). |
| **Secondary Ink** | `Colors.textSecondary` | `#475467` | Subtitles, metadata, descriptions (`7.5:1` on `#FFFFFF`, `6.9:1` on `#F4F7FB`). |
| **Tertiary Ink** | `Colors.textTertiary` | `#667085` | Placeholders, timestamps, captions (`5.0:1` on `#FFFFFF`). |
| **Inverse Ink** | `Colors.textInverse` | `#FFFFFF` | Text/icons on `accent`, `heroDark`, `error`, and `success` fills. |
| **Border** | `Colors.border` | `#E4E7EC` | 1px card, input, and floating bar hairlines. |
| **Border Strong** | `Colors.borderStrong` | `#D0D5DD` | Outlined buttons, active drag handles. |
| **Divider** | `Colors.divider` | `#F2F4F7` | In-card and inset list separators. |
| **Primary Accent** | `Colors.accent` | `#2563EB` | Primary CTAs, active tabs, live route polyline (`5.17:1` with `#FFFFFF`). |
| **Accent Hover / Pressed** | `Colors.accentHover` / `accentPressed` | `#1D4ED8` / `#1E40AF` | Pressed/active states for primary buttons and FAB. |
| **Accent Soft** | `Colors.accentLight` / `accentBorder` | `#EFF4FE` / `#C6DCFD` | Selected chips, tint badges, secondary highlight pills. |
| **Success** | `success` / `successDark` / `successLight` / `successBorder` | `#12B76A` / `#027A48` / `#ECFDF3` / `#A6F4C5` | Verified worker, available status, completed jobs. |
| **Warning** | `warning` / `warningDark` / `warningLight` / `warningBorder` | `#F79009` / `#B54708` / `#FFFAEB` / `#FEDF89` | Pending verification, in-progress states, star ratings. |
| **Error** | `error` / `errorDark` / `errorLight` / `errorBorder` | `#F04438` / `#B42318` / `#FEF3F2` / `#FECDCA` | Destructive actions, cancellations, validation errors. |
| **Scrim / Heavy Scrim** | `Colors.scrim` / `Colors.scrimHeavy` | `rgba(11, 21, 40, 0.48)` / `rgba(2, 6, 23, 0.88)` | Bottom sheet backdrops (`scrim`) and full-screen photo lightboxes (`scrimHeavy`). |

---

## 3. Typography & Numeric Precision

System native fonts are used for zero font-loading flicker and native platform readability (SF Pro on iOS, Roboto on Android, system-ui on Web).

- **Scale (`Typography.sizes` / `Typography.lineHeights`):**
  - `display`: `28 / 34` — Hero titles
  - `xxl`: `24 / 30` — Stat numbers, primary page titles
  - `xl`: `20 / 26` — Sheet titles, modal headers
  - `lg`: `18 / 24` — Navigation headers, section titles
  - `md`: `16 / 22` — Primary body, button (`md`), inputs
  - `sm`: `14 / 20` — Secondary body, list titles, button (`sm`)
  - `xs`: `12 / 16` — Metadata, helper text, subtitles
  - `xxs`: `11 / 14` — Tab labels, micro-badges
- **Cross-Platform Weight Discipline:**
  - Use `700` (`bold`) for primary headings/metrics, `600` (`semibold`) for labels/buttons/row titles, and `400` (`regular`) for body copy. Never rely on `500` vs `600` alone to establish hierarchy (Android OEM Roboto skins collapse `500`/`600`).
- **Tabular Numerals (`fontVariant: ['tabular-nums']`):**
  - Apply `fontVariant: ['tabular-nums']` on all live counters, distances (`120m`), ETAs (`4 min`), ratings (`4.9`), timestamps, and dashboard stats so numbers never jitter horizontally on updates.
- **Android Tight Badge Centering:**
  - Use `includeFontPadding: false` on compact pills (`StatusBadge`, unread counters) on Android so glyphs sit optically centered.

---

## 4. Spacing, Shape & Elevation

- **4pt / 8pt Spacing Scale (`Spacing`):** `xxs: 2`, `xs: 4`, `sm: 8`, `md: 12`, `lg: 16`, `xl: 20`, `xxl: 24`, `xxxl: 32`, `huge: 40`. Standard horizontal screen gutter is `Layout.screenPadding` (`16`).
- **Continuous Corner Geometry (`borderCurve: 'continuous'`):**
  - Apply `borderCurve: 'continuous'` on all cards, buttons, inputs, sheets, and floating bars (renders Apple squircles on iOS; safely ignored on Android/Web).
  - Standard Radii (`BorderRadius`):
    - Controls & Inputs: `lg` (`14`)
    - Standard Cards & Grouped Sections: `xl` (`18`)
    - Bottom Sheets: `sheet` (`24`)
    - Floating Tab Pill: `tabPill` (`28`) / `full` (`9999`)
    - Chips, Badges, Pills: `full` (`9999`) — avoid mixing `xs` (`4px`) and `full` (`9999px`) inside the same card.
- **Cross-Platform Shadows (`Shadows`):**
  - Always pair elevated surfaces with a `1px` `Colors.border` hairline so Android elevation halos stay crisp on `#F4F7FB`.
  - Presets: `none`, `subtle` (elevation `1`), `card` (elevation `2`), `elevated` (elevation `4`), `floating` (elevation `6`, for floating tab bars/FABs), `sheet` (upward shadow for bottom sheets).
  - Never place `overflow: 'hidden'` on the same `View` as an iOS shadow if the shadow must bleed outside; apply `overflow: 'hidden'` on an inner container when clipping images.

---

## 5. Component Architecture & Shared Primitives

All shared primitives are exported from `src/components/index.ts`.

### Core Primitives
- **`Button` / `SecondaryButton`**: Variants `primary`, `secondary`, `outline`, `ghost`, `danger`; sizes `sm` (`36px` visual height + `hitSlop={6}` for 48dp touch area), `md` (`44px`), `lg` (`50px`); opt-in `shape?: 'rounded' | 'pill'`; automatic `adjustsFontSizeToFit` (`minimumFontScale={0.85}`) truncation guard; reduced-motion-aware spring press + web-guarded haptics.
- **`TextInput`**: Opt-in `surface?: 'default' | 'subtle'` (`'default'` = `#FFFFFF` for Auth/Admin/forms on `#F4F7FB`; `'subtle'` = `#F4F7FB` for inputs inside pure-white sheets/cards).
- **`Card`**: Variants `default`, `elevated`, `outlined`, `flat`, and V2 `grouped` (pure white surface with crisp `1px` `Colors.border`, `BorderRadius.xl`, `borderCurve: 'continuous'`, zero heavy shadow — ideal for Settings/Profile sections on `#F4F7FB`).
- **`Header`**: Standardizes `chevron-back` navigation; opt-in `backButtonStyle?: 'plain' | 'circle'` and `transparent?: boolean` for map/hero headers.
- **`StatusBadge`**: Semantic pills (`neutral`, `success`, `warning`, `error`, `accent`) with improved `sm` vertical centering (`paddingVertical: 3.5`, `includeFontPadding: false`).
- **`Avatar`**: Sizes `xs` (`24px`), `sm` (`32px`), `md` (`44px`), `lg` (`56px`), `xl` (`72px`); opt-in `shape?: 'circle' | 'rounded'`.
- **`EmptyState`**: Unboxed, clean empty state with opt-in `compact?: boolean` for inline sections.
- **`RatingPromptCard`**: Uses `Ionicons` `star` icon (no Unicode `★`), haptic ticks on star/tag selection, and `borderCurve: 'continuous'`.
- **`TinagoMapView`**: Supports numeric `height` (inside `ScrollView`s) and `height="100%"` + `style` (inside full-bleed `flex: 1` containers).

### V2 Layout & Navigation Primitives
- **`SectionHeader`**: Consistent section title, optional subtitle, and right action (`actionLabel` + `onActionPress` or custom `rightElement`).
- **`ListItem`**: Flat grouped row with optional tinted icon circle, title, subtitle, trailing value/badge/chevron, destructive tone, and inset hairline divider (`isLast` omits bottom divider).
- **`Divider`**: Hairline separator (`Colors.divider`) with optional `insetLeft` and vertical `spacing`.
- **`SegmentedControl`**: Full-width pill/track segmented switcher with `hapticSelection()` and optional badge counts.

---

## 6. Modal, Sheet & Overlay Grammar

Legacy centered `Modal` alert boxes are **deprecated** in Seeker & Worker modes. Every overlay must use one of four standard primitives:

1. **Confirmations & Info Alerts → `ConfirmBottomSheet`:** Swipe-to-dismiss (`PanResponder`), `48dp` drag-handle hit zone, spring entrance (`MotionSpring.sheet`), `insets.bottom` clearance, haptic feedback on destructive confirms.
2. **Multi-Field Forms & Pickers → `FormBottomSheet`:** Keyboard-aware (`KeyboardAvoidingView` with `padding` on iOS, `height` on Android), swipe-to-dismiss handle, `44×44` close button, scrollable form body (`keyboardShouldPersistTaps="handled"`), and sticky primary CTA footer clearing `insets.bottom`.
3. **Full-Screen Photo Inspection → `ImageLightboxModal`:** Dark `Colors.scrimHeavy` backdrop, `useSafeAreaInsets().top` header padding (prevents notch/Dynamic Island collision), title, `44×44` close button, and `resizeMode="contain"` image view.
4. **Transient Feedback → `ToastBanner` / `ChatNotificationBanner`:** Floating top overlays clearing `insets.top`, auto-dismissing or swipeable, reduced-motion aware.

---

## 7. Responsive Layout & Safe-Area Hooks

Exported from `src/hooks/index.ts`:

- **`useFloatingTabClearance(options?)`**: Computes exact bottom `paddingBottom` for tabbed screens using `useSafeAreaInsets().bottom`, `Layout.floatingTabBarHeight` (`62`), and `Layout.floatingTabFabOverhang` (`24`). Eliminates hardcoded `40px` / `104px` magic numbers.
- **`useResponsiveMapHeight(variant)`**: Uses `useWindowDimensions().height` + `useSafeAreaInsets().top`:
  - `'booking'`: `clamp(210..310, Math.round(height * 0.30)) + insets.top`
  - `'tracking'`: `clamp(250..380, Math.round(height * 0.38)) + insets.top`
- **`useReducedMotion()`**: Subscribes to `AccessibilityInfo.isReduceMotionEnabled()` on native and `matchMedia('(prefers-reduced-motion: reduce)')` on web.

---

## 8. Motion & Haptics

Defined in `src/constants/motion.ts` and `src/utils/haptics.ts`:

- **`USE_NATIVE_DRIVER = Platform.OS !== 'web'`**: Prevents React Native Web console warnings while keeping 60fps native driver execution on iOS/Android Expo Go.
- **Spring Presets (`MotionSpring`):**
  - `press`: `{ stiffness: 420, damping: 24, mass: 0.8 }`
  - `sheet`: `{ stiffness: 260, damping: 28, mass: 0.85 }` (critically damped, zero overshoot)
  - `toast`: `{ stiffness: 280, damping: 24, mass: 0.8 }`
- **Reduced Motion Fallback:** When `useReducedMotion()` is `true`, springs collapse to instant/fast opacity fades (`MotionDuration.instant` / `100ms`), and continuous shimmer loops (`SkeletonBox`) render a static muted surface.
- **Haptics (`src/utils/haptics.ts`):** All calls (`hapticSelection`, `hapticLight`, `hapticSuccess`, `hapticWarning`) are no-ops on Web and wrapped in `.catch(() => {})` for Expo Go safety.

---

## 9. Accessibility & Protected Consumer Guarantees

- **Touch Targets:** Minimum `44–48dp` interactive area (via dimensions or `hitSlop`) on all buttons, close icons, list rows, and drag handles.
- **Semantics:** All interactive controls set `accessibilityRole` (`button`, `tab`), `accessibilityState` (`selected`, `disabled`, `busy`), and descriptive `accessibilityLabel` where icon-only.
- **Protected Consumers (Zero-Regression Contract):**
  - `src/components/AuthScreen.tsx`, `src/app/auth/*`, `src/app/_layout.tsx`, and `src/app/(admin)/verifications.tsx` are **never modified**.
  - All existing keys in `src/constants/theme.ts` and default prop behaviors on `Button`, `TextInput`, `Card`, `Header`, `Avatar`, `StatusBadge`, `LoadingIndicator`, `EmptyState`, and `ErrorMessage` remain 100% backward-compatible.
