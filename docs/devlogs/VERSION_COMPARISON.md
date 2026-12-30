# FixMo — Version Comparison (`main` vs `redesign/fixmo-v2` vs `redesign/fixmo-v3`)

> **Living Document Rule:** Update this file, the active version devlog (`DEVLOG_V2.md` or `DEVLOG_V3.md`), and `BUGS_AND_FIXES.md` after every feature or bug-fix milestone.
> Only record verified commits, file paths, implemented behavior, and observed test results.

---

## Branch Snapshot

| Branch | Base / HEAD Commit | Visual Identity | Status |
| :--- | :--- | :--- | :--- |
| `main` | `54eb22c` | Original FixMo MVP + Draft v5 UI | Frozen baseline (do not modify) |
| `redesign/fixmo-v2` | `b02323c` | **Direction A — Civic Precision** (Clean Utility) | Frozen V2 milestone (do not modify) |
| `redesign/fixmo-v3` | `a0597da` (active) | **V3 Expressive Atmospheric Bento + Carbon-Emerald Worker Console + PC Admin Portal** | Active development branch |

---

## Side-by-Side Evolution

| Area | `main` (`54eb22c`) | `redesign/fixmo-v2` (`b02323c`) | `redesign/fixmo-v3` (`a0597da`) |
| :--- | :--- | :--- | :--- |
| **Design System & Motion** | Basic `Colors`/`Spacing` tokens, ad-hoc inline styles, basic `Modal` dialogs | Direction A Civic Precision tokens, `useReducedMotion`, `useFloatingTabBarClearance`, `BottomSheet`, `ConfirmBottomSheet`, `FormBottomSheet`, `AppToast`, `SkeletonLoader` | Added V3 atmospheric layers (`Colors.heroNavy`, `bento*`, `category*`), `WorkerTheme`, `StaggerReveal`, `PulseBeacon`, `AnimatedProgressBar`, `ScalePressable`, `AtmosphericHeader` |
| **Seeker Home & Discovery** | Basic category list + static hero + basic map toggle | Structured Home, cleaned `Find a Worker` (`List \| Map`), cleaner `ServiceCategoryCard`, consistent badges | **Compact 4-column category launcher**, **3-detent `DraggableMapSheet`** (swipe-down to inspect full Barangay Tinago map + floating map toggle + recenter), tap-to-open `QuickProfileSheet` |
| **Worker Mode** | Cobalt-heavy cards sharing Seeker styling, crowded header, nested cards | Unified Civic Precision layout, cleaner cards, safe-area fixes, `Verified Worker` copy | **Distinct Carbon-Slate + Emerald `WorkerTheme` Field Dispatch Console**, Bright-Top + Inset Dark-Slate Live Duty & Technician ID Hero Cards, **restored white floating pill tab bar**, `isVerified` Live Duty gate, live `Location.watchPositionAsync` GPS |
| **Auth & Onboarding** | Standard Auth screen + Google OAuth | Preserved functional `AuthScreen.tsx` & role selection | Tested full redesign then **restored minimalist V2 Welcome / Options / Login / Sign Up layout** per user feedback |
| **Profiles, Pop-Ups & Micro-UX** | Inline `Alert.alert` / basic modals, inline profile edit | `FormBottomSheet` profile edit, `ConfirmBottomSheet`, `ImageLightboxModal` | **Floating animated `QuickProfileSheet`** (mini-banner, overlapping avatar, `Call` via `tel:`, `Message`, `View Full Profile`), `RecentReviewsSheet`, **dedicated full-screen `edit-profile.tsx`** for Seeker & Worker, `expo-clipboard` copy, photo zoom/share |
| **AI Damage Scan & Backend** | `classify-repair` Edge Function + `CameraView` + Gallery | Preserved MVP AI Scan flow | Hardened `classify-repair` (SSRF guard, 4 MB ceiling, thinking-part filter, `gemini-helium` → `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemini-4-hydrogen`, 12s timeout), `Uint8Array` binary photo upload, `formatFriendlyAiError`, **Retry AI Scan** button |
| **Realtime & Stability** | Basic Supabase Realtime channels | Same Realtime channels | Fixed `cannot add postgres_changes callbacks after subscribe()` across all 6 `.channel(...)` calls using unique monotonic channel suffixes while keeping shared typing Broadcast topic |
| **PC Admin Portal** | Centered single-column mobile-style card layout (`verifications.tsx`) | Protected & untouched in V2 | **V3.10 PC Command Center:** 248px Dark Navy Sidebar, 64px Top Utility Bar, 4-card KPI Bento Strip, Overview Panel, Master-Detail Split-Pane Verification Queue (2×2 live clearance viewer), Desktop Table Worker Directory, 2-col Category Grid (`src/components/admin/*`) |
