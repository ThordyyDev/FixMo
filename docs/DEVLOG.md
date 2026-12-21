# FixMo — Development Log

> Log only verified work performed in each session. Do not fabricate past entries or test results.

---

## 2026-12-21 (Part 2) — Draft v5 UI/UX Upgrade, Ratings & Reviews, GPS / Service Mode & Live Tracking, and In-App Notifications Center

### Features / Work Completed
- **Draft v5 UI/UX & Motion Upgrade:**
  - Installed `expo-haptics` via `npx expo install expo-haptics`; added `ConfirmBottomSheet`, `ToastBanner`, and spring press scale + haptics to `Button.tsx`.
  - Built dedicated full-screen Public Worker Profile (`src/app/(seeker)/worker-profile.tsx`), upgraded Find a Worker (`search.tsx`) with cobalt `List | Map` toggle, grouped Request Service (`request.tsx`) into white cards with sticky bottom CTA, and removed trailing arrow characters from CTA buttons.
- **Ratings & Reviews System:**
  - Created `public.reviews` table + completed-job seeker RLS in `supabase/migrations/20261221160000_reviews_gps_service_mode_and_notifications.sql`.
  - Built `src/services/reviews.ts` and `src/components/RatingPromptCard.tsx` (1–5★ + dynamic Grab-style tags + optional comment) wired to `(seeker)/request-details.tsx` and `(seeker)/requests.tsx` (`Rate Service ★` fallback pill).
  - Displayed live average ratings and reviews on `(seeker)/search.tsx`, `(seeker)/worker-profile.tsx`, and `(worker)/index.tsx`.
- **GPS, Distance, Service Mode & Live Tracking:**
  - Installed `expo-location` via `npx expo install expo-location`; added `service_mode` (`home_service` | `visit_technician`), seeker pin coordinates, and live worker GPS columns to `public.service_requests` (added to `supabase_realtime`).
  - Built `src/services/location.ts` (Haversine distance, ETA estimation, live GPS helper, Tinago Purok 1–4 pins).
  - Upgraded `(seeker)/request.tsx` with `Home Service` / `Visit Technician` toggle, compact Attach Photo inside Problem Description, and Pin Location + **Use My Current Location (GPS)** sheet.
  - Added distance badges on `(seeker)/search.tsx` & `(seeker)/worker-profile.tsx`, **Track Live** button on `(seeker)/requests.tsx`, Live GPS Tracking card on `(seeker)/request-details.tsx`, and automatic live worker GPS updates while `on_the_way` in `(worker)/request-details.tsx`.
- **In-App Notifications Center:**
  - Created `public.notifications` table + 4 automatic `SECURITY DEFINER` triggers (new request, status change, new review, worker verification update) + Realtime publication.
  - Built `src/services/notifications.ts` and `src/components/NotificationCenterSheet.tsx` (`All` | `Unread`, `Mark all read`, deep-linking), wired to live Bell icons with red unread badges on both `(seeker)/index.tsx` and `(worker)/index.tsx`.

---

## 2026-12-21 — Worker 4-Document Upload, Upgraded PC Admin Dashboard & Real-Time Messaging

### Features / Work Completed
- **Package & SQL Migrations:**
  - Installed SDK 58-compatible `expo-image-picker` via `npx expo install expo-image-picker` (using `mediaTypes: ['images']`).
  - Created `supabase/migrations/20261221120000_worker_verification_docs_and_admin_dashboard.sql` adding `police_clearance_path`, `nbi_clearance_path`, `residency_certificate_path`, `valid_id_path`, `rejection_reason`, and `documents_submitted_at` to `public.worker_profiles`; column-level worker `UPDATE` grants; updated `admin_update_worker_verification()` with `p_rejection_reason`; safe `worker_resubmit_verification()` RPC (using transaction-local GUC `fixmo.allow_worker_resubmit`); private Storage bucket `worker-verification-docs` with owner + admin RLS; and Admin `SELECT`/`UPDATE` policies for Dashboard stats and `service_categories`.
  - Created `supabase/migrations/20261221130000_realtime_messages.sql` adding `public.messages` table, indexes, participant-scoped RLS (writable during `accepted` → `in_service`, read-only archive on `completed`), and `supabase_realtime` publication membership.
- **Worker 4-Document Upload & Resubmission:**
  - Created `src/services/workerDocuments.ts` (`uploadWorkerVerificationDocument`, `getSignedWorkerDocumentUrl`, `resubmitWorkerVerification`, `countUploadedWorkerDocuments`) and `src/app/(worker)/documents.tsx` (progress bar, admin rejection feedback card, 4 upload cards with Camera/Gallery picker, private signed-URL thumbnails + full-size lightbox, and Resubmit button).
  - Updated `src/app/(worker)/index.tsx` (Pending/Rejected banner shows `X/4` progress, admin `rejection_reason`, and direct CTA to `/(worker)/documents`) and `src/app/(worker)/profile.tsx` (added `Verification Documents` menu row with `X/4 Uploaded` badge).
- **Upgraded PC Admin Dashboard:**
  - Expanded `src/services/admin.ts` with `getAllAdminWorkers`, `getAdminDashboardStats`, `getAllServiceCategoriesForAdmin`, `adminToggleServiceCategory`, and `rejectionReason` support on `adminUpdateWorkerVerification`.
  - Rewrote `src/app/(admin)/verifications.tsx` (preserving PC-only guard and Sign Out) with 4 live Barangay Tinago stat tiles, 3 tabs (**Verification Queue**, **Manage Workers** with search + Suspend/Re-Verify, **Service Categories** with Active/Hidden toggles), a **4-Document Inspector Modal** with signed URLs & full-size zoom, and an Approve / Reject / Suspend modal requiring a written reason for rejections/suspensions.
- **Real-Time Chat (Messaging) (`BUG-03` Resolved):**
  - Created `src/services/messages.ts` (`getUserConversations`, `getMessagesForRequest`, `sendChatMessage`, `markRequestMessagesRead`, `subscribeToRequestMessages`, `isRequestChatWritable`, `isRequestChatVisible`) and reusable `src/components/ChatThreadScreen.tsx` (live Supabase Realtime stream, quick-reply chips, read-only banner for completed jobs).
  - Added `src/app/(seeker)/chat.tsx` and `src/app/(worker)/chat.tsx`, registered hidden routes in both `_layout.tsx` files, rewrote `src/app/(seeker)/messages.tsx` and `src/app/(worker)/messages.tsx` to display real Active & Completed conversations with unread counts, and wired direct **Message** buttons in both `src/app/(seeker)/request-details.tsx` and `src/app/(worker)/request-details.tsx`.

### Affected Files
- `package.json`, `package-lock.json`
- `supabase/migrations/20261221120000_worker_verification_docs_and_admin_dashboard.sql` (new)
- `supabase/migrations/20261221130000_realtime_messages.sql` (new)
- `src/types/index.ts`, `src/services/index.ts`, `src/components/index.ts`
- `src/services/workerDocuments.ts` (new), `src/services/admin.ts`, `src/services/messages.ts` (new)
- `src/components/ChatThreadScreen.tsx` (new)
- `src/app/(worker)/_layout.tsx`, `src/app/(worker)/documents.tsx` (new), `src/app/(worker)/index.tsx`, `src/app/(worker)/profile.tsx`, `src/app/(worker)/messages.tsx`, `src/app/(worker)/chat.tsx` (new), `src/app/(worker)/request-details.tsx`
- `src/app/(seeker)/_layout.tsx`, `src/app/(seeker)/messages.tsx`, `src/app/(seeker)/chat.tsx` (new), `src/app/(seeker)/request-details.tsx`
- `src/app/(admin)/verifications.tsx`

### Verification
- `npx tsc --noEmit`: 0 errors.
- `npx eslint` on all 19 created/modified files: 0 errors.

---

## 2026-12-16 — T-03C: 100% Free Auth, Role Onboarding, Strict Routing & PC-Only Admin

### Features / Work Completed
- **Packages & DB Migration:**
  - Installed SDK 58-compatible `expo-web-browser` and `expo-auth-session` via `npx expo install` (config plugin automatically registered in `app.json`).
  - Created `supabase/migrations/20261216130000_add_profile_age_column.sql` to add `age integer` (`15..120` constraint) to `public.profiles`.
  - Enabled `detectSessionInUrl: Platform.OS === 'web'` in `src/services/supabase.ts` for Web OAuth redirects.
- **Google OAuth & Onboarding Context (`src/contexts/AuthContext.tsx`, `src/app/auth/callback.tsx`, `src/services/profile.ts`, `src/types/index.ts`):**
  - Added `WebBrowser.maybeCompleteAuthSession()`, `resolveNativeOAuthRedirectUri()` (forces `exp://<host>/--/auth/callback` in Expo Go so `app.json`'s `fixmo` scheme never blocks Expo Go callbacks), `signInWithGoogle()` (with `prompt: 'select_account'`, Android `{ createTask: true, useProxyActivity: false, showInRecents: false }` for `FLAG_ACTIVITY_NO_HISTORY`, and single-consume callback deduplication), `/auth/callback` screen, and `completeRoleOnboarding()`.
  - Stopped auto-creating `'seeker'` rows in `AuthContext.tsx`; authenticated users without a `public.profiles` row now route to `/auth/role-select`.
  - Added `validateAge` and `validatePhoneNumber` helpers in `src/services/profile.ts` and persisted `age` on profile create/update.
- **Auth UI, First-Time Onboarding & Booking Phone Guard:**
  - Wired **Continue With Google** in `src/components/AuthScreen.tsx` alongside **Continue With Email** and **Sign Up With Email** (100% free — no SMS/WhatsApp OTP, no Admin option, no Web sizing overrides).
  - Created `src/app/auth/role-select.tsx` (registered in `src/app/auth/_layout.tsx`) where first-time users choose **Service Seeker** or **Skilled Worker** (never Admin), fill Legal/Full Name, Age, Username, and `+63` Mobile Number; workers also pick Trade/Specialty chips, Years of Experience, Service Area, and Bio, starting as `Pending Verification`.
  - Added Booking Phone Guard in `src/app/(seeker)/request.tsx` requiring legacy/existing seekers without a saved phone to save a `+63` mobile number before booking.
- **Strict Role Routing, Switcher Removal & PC-Only Admin:**
  - Updated `src/app/_layout.tsx` and `src/app/index.tsx` to route strictly by `public.profiles.role` (`seeker` → `/(seeker)`, `worker` → `/(worker)`, `admin` → `/(admin)/verifications`) and block cross-role access.
  - Removed Seeker ↔ Worker role switcher UI from `src/app/(seeker)/index.tsx`, `src/app/(seeker)/profile.tsx`, `src/app/(worker)/index.tsx`, and `src/app/(worker)/profile.tsx`.
  - Added dynamic verification badge + **Pending Barangay Verification** banner to `src/app/(worker)/index.tsx`.
  - Locked `src/app/(admin)/verifications.tsx` to PC Web (`Platform.OS !== 'web'` shows an **Admin Portal is PC-Only** screen with Sign Out), added a **Sign Out** button to the PC Admin header, and replaced Web-incompatible `Alert.alert` approvals with a cross-platform confirmation `<Modal>`.

### Affected Files
- `app.json`, `package.json`, `package-lock.json`
- `supabase/migrations/20261216130000_add_profile_age_column.sql` (new)
- `src/services/supabase.ts`, `src/services/profile.ts`, `src/types/index.ts`
- `src/contexts/AuthContext.tsx`, `src/contexts/index.ts`
- `src/components/AuthScreen.tsx`
- `src/app/auth/_layout.tsx`, `src/app/auth/role-select.tsx` (new), `src/app/auth/callback.tsx` (new)
- `src/app/_layout.tsx`, `src/app/index.tsx`
- `src/app/(seeker)/index.tsx`, `src/app/(seeker)/profile.tsx`, `src/app/(seeker)/request.tsx`
- `src/app/(worker)/index.tsx`, `src/app/(worker)/profile.tsx`
- `src/app/(admin)/verifications.tsx`

### Testing Results & Supabase Setup Completed
- `npx tsc --noEmit`: 0 errors.
- `npx eslint` on all touched files: 0 errors (pre-existing `unicode-bom` warnings only).
- **Supabase Applied:** Ran `20261216130000_add_profile_age_column.sql` and `20261214140000_worker_select_assigned_seeker_profile.sql`, updated `tataiizx187@gmail.com` (`@fixmotest`) `profiles.role` to `'worker'`, published Google Cloud OAuth app (`FixMo`) to Production, enabled Google provider in Supabase, and saved `http://localhost:8081/**`, `fixmo://**`, `exp://**`, `exps://**` redirect patterns.
- **Live Verification:** Confirmed Google Sign-In works end-to-end on both PC Chrome (`http://localhost:8081`) and Android Expo Go (`exp://<tunnel>/--/auth/callback`), including **Sign Out → Continue With Google** re-login. *(Note: Antigravity IDE's built-in browser blocks `https://` → `http://localhost` redirects, so PC Google OAuth should be tested in Chrome/Edge.)*

---

## 2026-12-14 — T-01: Worker Job Lifecycle Mutations

### Features / Work Completed
- **BUG-07 — Fixed Seeker Hidden-Tab Redirect (`src/app/(seeker)/_layout.tsx`):**
  - Replaced `href: null` with `tabBarButton: () => null` and `tabBarItemStyle: { display: 'none' }` on `search`, `request`, and `request-details` so Expo Router v58 does not redirect them back to `/`.
  - Verified live on `http://localhost:8082/`: category taps stay on `/search`, 5-tab bar remains clean, `All Categories` lists verified worker `@fixmotest` (`Plumbing`), with 0 console errors and 0 failed network requests.
- **Bug Sweep Fixes (`BUG-09`–`BUG-12`):**
  - Wired `Go Offline` / `Go Online` on `src/app/(worker)/index.tsx` to `getWorkerProfile` + `updateWorkerProfile` so availability persists in Supabase.
  - Switched `src/app/(seeker)/search.tsx` to `useFocusEffect` so verified workers refresh on return.
  - Added `onBack={() => router.back()}` to `src/app/design-system.tsx`.
  - Fixed `Barangay Desk` tab filtering in `src/app/(worker)/messages.tsx` and cleared `actionError` on tab switch in `src/app/(worker)/requests.tsx`.
- **Draft v4 UI Redesign Applied (Theme, Auth, Floating Pill Tab Bar, Seeker Home, Grab-Style AI Scan, Worker Dashboard & Details):**
  - Updated `src/constants/theme.ts` to the Modern Civic Cobalt palette (`background: #F4F7FB`, `accent: #2563EB`, `heroDark: #0B1528`, `sky: #0284C7`).
  - Added animated `SkeletonBox` and `SkeletonCard` (`src/components/SkeletonCard.tsx`) and wired skeletons into Seeker Home, Search, and Requests loading states.
  - Redesigned `src/components/AuthScreen.tsx` to Draft v4's 3-step MoveIT-inspired flow (Welcome `#0B1528` hero → Login Options → Clean Email Login/Sign-Up preserving real Supabase Auth).
  - Implemented floating pill bottom navigation in `src/app/(seeker)/_layout.tsx` (with elevated cobalt AI Scan FAB) and `src/app/(worker)/_layout.tsx` (hiding tab bar on `scan`, `request`, and `request-details`).
  - Redesigned `src/app/(seeker)/index.tsx` (top-bar pills, cobalt AI Scan hero card with sparkle, 4-column tinted category grid + `See All →`, grouped `Barangay Tinago Desks` card) and `src/app/(seeker)/scan.tsx` (Grab-style dark corner-bracket viewfinder with 4 categories including `Appliance Repair`).
  - Updated `src/app/(worker)/index.tsx` (`#0B1528` hero + overlapping 3-card stats) and `src/app/(worker)/request-details.tsx` (5-bar progress indicator + unified Client/Issue/Schedule card).
- **UI & UX Polish Pass (Both Seeker & Worker):**
  - Created dedicated full-screen `src/app/(worker)/request-details.tsx` (registered in `(worker)/_layout.tsx` with `tabBarButton: () => null` + `tabBarItemStyle: { display: 'none' }`) featuring 5-step Job Progress Stepper, Client Info, Diagnostic Photo handling, and sticky primary next-step CTA.
  - Replaced cramped `Update Job Status` & `Job Order Details` modals in `src/app/(worker)/requests.tsx` with card-level navigation to `/(worker)/request-details` and direct next-step CTA (`Mark On the Way` → `Mark Arrived` → `Start Service` → `Complete Job`).
  - Added quick **Cancel** button + confirmation `<Modal>` on pending cards in `src/app/(seeker)/requests.tsx` and added `resolveDiagnosticImageUri()` (`src/utils/media.ts`) across both Seeker & Worker details screens so non-URL placeholders never render a blank gray image box.
  - Cleaned up `src/app/(seeker)/profile.tsx` and `src/app/(worker)/profile.tsx`: moved `SupabaseConnectionCard` and `Design System` under a collapsed `__DEV__`-only **Developer Tools** toggle in the footer, removed dead `onPress={() => {}}` rows, added real **Personal Information** edit modal (`updateProfile` + `refreshProfile`), and replaced info alerts with cross-platform `<Modal>` dialogs.
  - Replaced hardcoded Worker Dashboard placeholders (`14 Completed`, `4.9 Rating`, `2:00 PM` schedule) in `src/app/(worker)/index.tsx` with real counts (`Completed`, `Assigned`, `New Leads`) and real **Active & Scheduled Jobs**.
  - Created scoped SQL migration `supabase/migrations/20261214140000_worker_select_assigned_seeker_profile.sql` so assigned workers can read seeker contact info without exposing other profiles.
  - Fixed `BUG-14` Web tab bar labels in `src/app/(seeker)/_layout.tsx` and `src/app/(worker)/_layout.tsx`.
  - Verified live on `http://localhost:8082/` across Worker and Seeker modes (`0` console errors, `0` failed network requests) and `npm run typecheck` (`0` errors).
- **T-02 — Seeker Request Cancel:**
  - Added `cancelSeekerServiceRequest` in `src/services/serviceRequests.ts` (scoped to authenticated seeker and `pending` requests).
  - Added **Cancel Request** button, cross-platform confirmation `<Modal>`, and inline `cancelError` banner in `src/app/(seeker)/request-details.tsx`.
  - `npm run typecheck`: 0 errors.
- **T-01 RLS Migration & Live Verification (`BUG-01` Resolved):**
  - Applied `supabase/migrations/20261214120000_service_requests_lifecycle_update_rls.sql` in Supabase (`Success. No rows returned`).
  - Verified **Accept Job** live on `http://localhost:8082/requests`: `PATCH /rest/v1/service_requests` returned `HTTP 200` (`status: "accepted"`), moving the lead from `New Leads (4)` to `Assigned (1)` with 0 console errors.
- **T-01 — Worker Job Actions:**
  - Added `getAllowedWorkerTransitions` and `updateWorkerServiceRequestStatus` in `src/services/serviceRequests.ts` with transition validation and clear RLS error handling.
  - Replaced `Alert.alert` placeholder stubs in `src/app/(worker)/requests.tsx` with real **Accept Job** (`accepted`), **Decline** (`rejected` with confirmation), and **Update Status** (`on_the_way` → `arrived` → `in_service` → `completed`) actions, plus per-card loading/disabled state (`updatingId`).

### Affected Files
- `src/services/serviceRequests.ts`
- `src/app/(worker)/requests.tsx`
- `docs/TASKS.md`
- `docs/DEVLOG.md`

### Testing Results
- `npm run typecheck`: 0 errors.
- `npx eslint src/services/serviceRequests.ts src/app/(worker)/requests.tsx`: 0 errors in new code; 1 pre-existing `react-hooks/preserve-manual-memoization` error on line 92 of `(worker)/requests.tsx`.
- Live Supabase RLS update test on device: Pending user test.

### Next Steps
1. Test **T-01** on your phone (Accept / Decline / Update Status) to confirm Supabase RLS permits worker status updates.
2. Implement **T-02**: Seeker request cancellation in `src/app/(seeker)/request-details.tsx`.

---

## 2026-12-09 — Project Resume, SDK 58 Upgrade & Documentation Setup

### Features / Work Completed
- **Expo SDK 58 Upgrade** *(completed in prior IDE session `14848233`, verified in current repo)*:
  - Upgraded `expo` to `^58.0.0` and updated 14 SDK-compatible packages (`expo-router@~58.0.35`, `react@19.3.0`, `react-native@0.88.1`, etc.).
  - Fixed TypeScript compatibility in `src/app/(seeker)/_layout.tsx`, `src/app/(worker)/_layout.tsx`, and `src/components/TextInput.tsx`.
  - Confirmed app runs on physical device via `npx expo start --clear --tunnel ngrok`.
- **Thesis Alignment Audit**:
  - Audited codebase against `Chapter1-3_RevisionDec3801.docx` (Chapters 1–3).
  - Identified implemented vs. simulated/missing features and manuscript discrepancies.
- **Documentation System Created**:
  - Created `docs/PROJECT.md`, `docs/TASKS.md`, `docs/DEVLOG.md`, `docs/BUGS.md`, `docs/UI_DESIGN.md`, and `docs/references/`.

### Affected Files (This Session)
- `docs/PROJECT.md` (new)
- `docs/TASKS.md` (new)
- `docs/DEVLOG.md` (new)
- `docs/BUGS.md` (new)
- `docs/UI_DESIGN.md` (new)
- `docs/references/` (new)

*(Note: Uncommitted code changes from prior sessions remain in the working tree across `app.json`, `package.json`, `package-lock.json`, `eslint.config.js`, `assets/auth-hero-bg.jpg`, `src/components/`, and `src/app/`.)*

### Testing Results (Observed in Handoff)
- `npx expo-doctor`: 20/20 checks passed.
- `npm run typecheck` (`tsc --noEmit`): 0 errors.
- `npx expo lint`: 54 pre-existing issues (21 errors, 33 warnings — mostly React 19 ESLint rules in `eslint-config-expo@~58.0.4`).

### Next Steps
1. Implement **T-01**: Wire worker Accept / Decline / Status progression in `src/app/(worker)/requests.tsx` and `src/services/serviceRequests.ts`.
2. Implement **T-02**: Wire seeker cancellation in `src/app/(seeker)/request-details.tsx`.
3. Begin **T-03**: Real camera/gallery capture and 4-category AI classification in `src/app/(seeker)/scan.tsx`.
