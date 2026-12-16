# FixMo — UI Design System

Source of truth: `src/constants/theme.ts`, `src/components/`, and `src/app/design-system.tsx`.

---

## 1. Color Palette (`Colors`)
| Token | Hex | Usage |
|---|---|---|
| `background` | `#F4F7FB` | App & screen background (Modern Civic Cobalt canvas) |
| `surface` | `#FFFFFF` | Cards, sheets, inputs |
| `heroDark` | `#0B1528` | Deep navy auth & worker dashboard hero |
| `surfaceSecondary` | `#F1F3F5` | Soft gray utility surfaces |
| `textPrimary` | `#191C21` | Headings & primary body |
| `textSecondary` | `#667085` | Descriptions & labels |
| `textTertiary` | `#98A2B3` | Placeholders & hints |
| `border` / `borderStrong` | `#EAECF0` / `#D0D5DD` | Hairline & active borders |
| `accent` | `#2563EB` | Primary CTA, active tabs, links (`accentLight: #EFF4FE`) |
| `success` | `#12B76A` | Verified, available, completed (`successLight: #ECFDF3`) |
| `warning` | `#F79009` | Pending, in-progress, caution (`warningLight: #FFFAEB`) |
| `error` | `#F04438` | Errors, cancelled, rejected (`errorLight: #FEF3F2`) |

---

## 2. Typography, Spacing & Layout (`Typography`, `Spacing`, `BorderRadius`, `Layout`)
- **Font Sizes:** `xxs: 11`, `xs: 12`, `sm: 14`, `md: 16`, `lg: 18`, `xl: 20`, `xxl: 24`, `display: 28`
- **Weights:** `regular: '400'`, `medium: '500'`, `semibold: '600'`, `bold: '700'`
- **Spacing Scale:** `xxs: 2`, `xs: 4`, `sm: 8`, `md: 12`, `lg: 16`, `xl: 20`, `xxl: 24`, `xxxl: 32`, `huge: 40`
- **Border Radius:** `xs: 4`, `sm: 6`, `md: 10`, `lg: 14`, `xl: 18`, `xxl: 24`, `full: 9999`
- **Layout Constants:** `screenPadding: 16`, `touchTargetMin: 48`, `inputHeight: 48`, `buttonHeightSm/Md/Lg: 36 / 44 / 50`
- **Shadows:** `none`, `subtle`, `card`, `elevated`

---

## 3. Reusable Components (`src/components/`)
| Component | Purpose |
|---|---|
| `ScreenContainer` | Safe-area wrapper with consistent screen padding & background |
| `Header` | Screen header with title/navigation |
| `Card` | White elevated/bordered container |
| `Button` | Primary/secondary/outline action buttons |
| `TextInput` | Styled form input with label/error states |
| `StatusBadge` | Color-coded status pills (pending, verified, completed, etc.) |
| `ServiceCategoryCard` | Category tile with icon & label |
| `Avatar` | User/worker profile avatar with fallback |
| `LoadingIndicator` | Standardized loading state |
| `EmptyState` | Empty list/queue state with message & optional action |
| `ErrorMessage` | Inline error banner/state |
| `SupabaseConnectionCard` | Backend connectivity diagnostic card |
| `AuthScreen` | Draft v4 3-step MoveIT-inspired auth flow (Welcome → Options → Email) |
| `SkeletonCard` | Animated loading shimmer (`SkeletonBox` & `SkeletonCard`) |

---

## 4. Screen Design Guidelines
- **Reuse tokens & components:** Always import `Colors`, `Spacing`, `Typography`, `BorderRadius`, `Shadows`, `Layout` from `@/constants/theme` and primitives from `@/components`.
- **Light utility aesthetic:** Keep screens clean, high-contrast, and mobile-first (`touchTargetMin >= 48`).
- **Role separation:** Seeker uses a 5-tab bar with centered **AI Scan** FAB; Worker uses a 4-tab bar; Admin uses a dedicated verification queue.
- **Showcase route:** Preview tokens and components in-app via `src/app/design-system.tsx`.

---

## 5. UI References
- Store future UI mockups and screenshots in `docs/references/` and track layout analyses in [UI_REFERENCES.md](./UI_REFERENCES.md).
- *No reference images added yet.*
