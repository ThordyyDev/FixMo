# FixMo — V2 & V3 Bugs and Fixes Log

> **Rule:** Every bug discovered during development, live device testing, or Visual QA must be logged here with its root cause, affected files, fix commit, and verification status.  
> *(For earlier MVP/`main` bugs `BUG-01` through `BUG-18`, see [docs/BUGS.md](../BUGS.md).)*

---

## V3 Bugs & Fixes (Resolved)

| ID | Issue | Severity | Root Cause | Affected Files | Fix & Commit |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **V3-BUG-01** | `cannot add postgres_changes callbacks ... after subscribe()` fatal crash in Expo Go / Web | **Critical** | Shared static Supabase Realtime channel names (e.g. `fixmo-request-live-${id}`) caused mounted tabs/screens to attach `postgres_changes` listeners to an already-subscribed channel instance | `src/services/location.ts`, `src/services/messages.ts`, `src/services/notifications.ts`, `src/hooks/useChatNotifications.ts`, `src/app/(seeker)/messages.tsx`, `src/app/(worker)/messages.tsx` | Added unique monotonic channel instance suffixes on all 6 `.channel(...)` subscriptions while keeping the shared cross-user Broadcast typing topic (`fixmo-chat-typing-${requestId}`). Fixed in `1652e78`. |
| **V3-BUG-02** | Tapping **Edit Profile** bounced immediately back to Home | **High** | Setting `href: null` on `<Tabs.Screen name="edit-profile" />` caused Expo Router v58 `useVisibleTabsWithRedirect` to treat the route as hidden and redirect away | `src/app/(seeker)/_layout.tsx`, `src/app/(worker)/_layout.tsx` | Removed `href: null`, used `options={{ title: 'Edit Profile' }}`, and hid the route strictly via `VISIBLE_TABS` and `HIDDEN_TAB_BAR_ROUTES`. Fixed in `2e1262f`. |
| **V3-BUG-03** | Unsaved Edit Profile form fields wiped when uploading a new avatar | **Medium** | `useEffect` synced `form` state unconditionally whenever `profile` refreshed after avatar upload | `src/app/(seeker)/edit-profile.tsx`, `src/app/(worker)/edit-profile.tsx` | Guarded form hydration with dirty-field tracking (`isDirty`) so avatar updates don't overwrite unsaved inputs. Fixed in `4f6a1a2`. |
| **V3-BUG-04** | AI Scan printed raw Gemini `503` JSON & `gemini-4-hydrogen` aborted at `8s` | **High** | `gemini-3.8-flash` & `gemini-3.5-flash-lite` hit `503` spikes, `8_000ms` per-model timeout cut off `gemini-4-hydrogen`, raw JSON error was rendered verbatim, and `scan.tsx` lacked a Retry button | `supabase/functions/classify-repair/index.ts`, `src/services/aiScan.ts`, `src/app/(seeker)/scan.tsx` | Updated chain to `gemini-helium` → `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemini-4-hydrogen`, raised timeout to `12s` (`35s` client), added `formatFriendlyAiError`, binary `Uint8Array` photo upload, and **Retry AI Scan** button. Fixed in `f18cf88`; live endpoint verified `200 OK`. |
| **V3-BUG-05** | Worker Dashboard & Profile leaked Seeker Cobalt colors, had `isVerified` Live Duty bypass, and used 1-shot GPS | **High** | Legacy Cobalt tokens and missing verification guard on the availability toggle | `src/app/(worker)/index.tsx`, `src/app/(worker)/request-details.tsx`, `src/app/(worker)/requests.tsx`, `src/services/serviceRequests.ts` | Applied `WorkerTheme` / `accentScheme="worker"`, gated Live Duty toggle on `isVerified`, and upgraded tracking to `Location.watchPositionAsync`. Fixed in `2db502d`, `64a3374`. |
| **V3-BUG-06** | Seeker Booking #2 kept previous `<Tabs>` state; `request-details.tsx` showed stale `existingReview`; `worker-profile.tsx` looped on focus | **High** | Missing reset on route param change, missing `existingReview` reset, and unstable `useFocusEffect` callback dependencies | `src/app/(seeker)/request.tsx`, `src/app/(seeker)/request-details.tsx`, `src/app/(seeker)/worker-profile.tsx` | Reset booking state cleanly, cleared stale review state, and stabilized `worker-profile.tsx` focus refetch. Fixed in `8a2e7a7`, `f7daa1f`. |
| **V3-BUG-07** | `QuickProfileSheet` nested `<Pressable>` warning & wrong `ChatThreadScreen` fallback location | **Medium** | Nested interactive `Pressable` inside card wrapper and generic fallback address | `src/components/QuickProfileSheet.tsx`, `src/components/ChatThreadScreen.tsx` | Removed nested `Pressable` and fixed Barangay Tinago, Cebu City fallback. Fixed in `4b723b8`. |
| **V3-BUG-08** | `classify-repair` Edge Function accepted arbitrary image URLs & truncated `confidence: 0` | **High** | Missing Supabase Storage origin/bucket check and falsy `||` fallback on `confidence: 0` | `supabase/functions/classify-repair/index.ts` | Enforced strict Supabase Storage `diagnostic-photos` origin check, 4 MB cap, and `Number.isFinite` confidence parsing. Fixed in `2db502d`. |
| **V3-BUG-09** | PC Admin Dashboard `1024×768` 3+1 KPI orphan wrap, cramped split-pane rail, and async document-modal race | **Medium** | `minWidth: 200` on desktop KPI cards forced 4th card onto new row at `1024px`; rapid worker modal switches lacked request-ID guard; split-pane fetch lacked `try/catch` | `src/components/admin/AdminKpiStrip.tsx`, `src/components/admin/AdminVerificationSplitPane.tsx`, `src/components/admin/AdminModals.tsx`, `src/app/(admin)/verifications.tsx` | Set KPI `minWidth: 160`, responsive split-pane rail (`264px` / `340px`), `try/catch` around signed URL fetch, and `inspectRequestIdRef` stale-response guard. Fixed in `a0597da`. |

---

## V2 Bugs & Fixes (Resolved in `redesign/fixmo-v2` @ `b02323c`)
- **Fixed Floating Tab Bar Overlap:** Replaced hardcoded `104px` bottom padding with `useFloatingTabBarClearance()` (`safe-area` + measured pill height).
- **Fixed Legacy `Alert.alert` Web No-Ops:** Replaced remaining user-facing confirmation alerts with cross-platform `ConfirmBottomSheet` and `AppToast`.
- **Fixed Form Keyboard Obstruction:** Migrated profile/form modals to keyboard-aware `FormBottomSheet`.
- **Fixed Visual Inconsistencies Across Seeker & Worker:** Standardized `StatusBadge`, `Button`, `Card`, `EmptyState`, and `Header` variants under Direction A (`b02323c`).

---

## Known Open / Environmental Items
- **Pre-existing `unicode-bom` lint warnings (18 files):** Present in untouched legacy `src/components/*`, `src/constants/theme.ts`, `src/contexts/*`, and `src/services/*` files from `main` (0 lint errors; 0 warnings in V3-authored files).
- **Physical Device Verification Pending for Hardware Features:** `CameraView`, live GPS (`Location.watchPositionAsync`), physical haptics, and Android hardware back behavior require Expo Go on a physical phone (cannot be verified in Expo Web).
- **Photo Upload Check on Android (`uploadDiagnosticPhoto`):** Updated to `Uint8Array` binary upload in `f18cf88`; pending user confirmation on Expo Go Android after reload.
