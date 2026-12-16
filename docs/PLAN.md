# FixMo — Master Implementation Plan

**Goal:** Deliver a complete, stable, defense-ready mobile app for **Barangay Tinago, Cebu City** aligned with `Chapter1-3_RevisionDec3801.docx`.

## Locked Product Decisions
- **1-Tap Google Sign-In (No Sign-Up Form):** Primary login via Google OAuth (Supabase Auth + `expo-web-browser` / `expo-auth-session`). First-time users pick **Service Seeker** or **Skilled Worker** on a 1-step onboarding screen. Keep a lightweight **Email Sign-In** fallback for **Barangay Admin** and test accounts. *(Skip Facebook OAuth to avoid Meta Business/App Review blocks during defense.)*
- **Fixed Roles (No Switching in Production):** Remove/hide the test Seeker ↔ Worker role switcher; route strictly by `public.profiles.role` (`seeker` | `worker` | `admin`).
- **4-Document Worker Verification:** Workers must upload **Police Clearance**, **NBI Clearance**, **Certificate of Residency**, and **Valid Government ID** to a private Supabase Storage bucket before Admin approval.
- **4-Category AI Scan (Decision Support Only):** `Plumbing`, `Electrical Repair`, `Carpentry`, `Appliance Repair` with `< 75%` confidence fallback pills.

---

## Phased Build Plan

### Phase 0 — Already Complete
- Expo SDK 58 upgrade, typecheck clean, live Web + Expo Go ready
- Core Supabase schema, RLS, `worker_discovery`, admin approval RPC
- Seeker category browsing, verified worker search, request creation, quick cancel (`T-02`)
- Worker Job Orders, dedicated full-screen `request-details.tsx`, lifecycle mutations (`T-01`), real Dashboard stats, cleaned-up Profiles
- Pending SQL to run in Supabase: `supabase/migrations/20261214140000_worker_select_assigned_seeker_profile.sql`

---

### Phase 1 — 1-Tap Google Auth & Role Onboarding (`T-03C`)
1. Enable **Google OAuth** in Supabase Dashboard + Google Cloud Console redirect URL.
2. Install `expo-web-browser` and `expo-auth-session` via `npx expo install`.
3. Update `AuthScreen.tsx` & `AuthContext.tsx`:
   - Primary **Continue with Google** button + compact **Email Sign-In** fallback (for Admin/testing).
   - Remove the manual Sign Up tab/form for regular users.
4. Add first-time **Role Onboarding** screen (auto-fills name/avatar from Google → pick **Service Seeker** or **Skilled Worker** → creates `public.profiles` row).
5. Enforce strict `profiles.role` routing in `src/app/_layout.tsx` and remove/hide the test Seeker ↔ Worker switcher.

---

### Phase 2 — Worker 4-Document Verification (`T-03B`)
1. Create private Supabase Storage bucket `worker-verification-docs` with RLS (owner + admin read/write only).
2. Add `worker_verification_documents` table (or columns on `worker_profiles`) for:
   - `police_clearance_path`
   - `nbi_clearance_path`
   - `residency_certificate_path`
   - `valid_id_path`
   - `rejection_reason`
3. Add document upload UI in Worker onboarding / `(worker)/profile.tsx` using `expo-image-picker`.
4. Add secure signed-URL document preview + rejection reason input in `(admin)/verifications.tsx`.

---

### Phase 3 — Real Camera & 4-Category AI Scan (`T-03`)
1. Install `expo-image-picker` and `expo-image-manipulator` via `npx expo install` (Expo Go compatible).
2. Build real flow in `(seeker)/scan.tsx`:
   - Capture with Camera or Pick from Gallery → **Photo Confirmation** (`Retake` / `Analyze with AI`).
   - Compress photo → upload to `diagnostic-photos` Supabase Storage bucket.
   - Invoke Supabase Edge Function (`classify-repair`) calling Vision AI (API key kept server-side).
   - Map result to the 4 thesis categories; if `confidence < 0.75`, show clickable suggested category pills (fallback).
   - Route directly to verified workers with the uploaded `image_path` pre-attached to the booking.

---

### Phase 4 — Coordination, Feedback & Location (`T-04` – `T-07`)
1. **T-04 Real-Time Messaging:** `public.messages` table + RLS scoped to `service_requests` participants + live thread screen via Supabase Realtime + quick-reply chips.
2. **T-05 Ratings & Reviews:** `public.reviews` table (1 per `completed` request) + post-completion 1–5 star rating modal in `(seeker)/request-details.tsx` + live average rating in `worker_discovery` & Worker Dashboard.
3. **T-06 GPS, Distance & Service Mode:** Add `service_mode` (`home_service` | `visit_technician`), `expo-location` coordinates, distance badge on worker cards, and live location sharing while `on_the_way`.
4. **T-07 In-App Notifications:** `public.notifications` table populated by DB trigger on `service_requests.status` changes, displayed in the Notifications tab.

---

### Phase 5 — Defense Prep & Deployment (`T-08` – `T-10`)
1. **T-08:** Sync `Chapter1-3_RevisionDec3801.docx` (SDK 58 versions, updated ERD/Data Dictionary, 1-Tap Google Auth, 4 verification docs, remove leftover "Virtual Try-On" text).
2. **T-09:** Clean up remaining `npx expo lint` warnings/errors.
3. **T-10:** Build & test defense-ready APK/IPA via EAS (`npx eas-cli@latest build`).
