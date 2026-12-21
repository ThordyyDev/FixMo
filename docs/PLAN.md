# FixMo — Master Implementation Plan

**Goal:** Deliver a complete, stable, defense-ready mobile app for **Barangay Tinago, Cebu City** aligned with `Chapter1-3_RevisionDec3801.docx`.

## Locked Product Decisions
- **100% Free Auth (Google 1-Tap + Email/Password):** Primary login via Google OAuth (Supabase Auth + `expo-web-browser` / `expo-auth-session`), plus **Continue With Email** (for Admin and existing testers) and **Sign Up With Email** for non-Gmail users. No paid SMS or WhatsApp OTP. First-time users complete Role Onboarding (**Service Seeker** or **Skilled Worker**, never Admin) with Legal/Full Name, Age, Username, and `+63` Mobile Number (plus Specialties for Workers, who start as `Pending Verification`).
- **Fixed Roles & PC-Only Admin:** Seeker ↔ Worker role switcher removed; strict routing by `public.profiles.role` (`seeker` | `worker` | `admin`). Only Super Admin (via Supabase) creates Admins; Admin Verification Portal is restricted to PC Web (`Platform.OS === 'web'`).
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

### Phase 1 — 100% Free Auth, Role Onboarding, Strict Routing & PC-Only Admin (`T-03C`) — *Implemented*
1. Installed `expo-web-browser` and `expo-auth-session` via `npx expo install` + created `20261216130000_add_profile_age_column.sql`.
2. Updated `AuthScreen.tsx` & `AuthContext.tsx` with 1-tap **Continue With Google**, **Continue With Email**, and **Sign Up With Email** (no SMS/WhatsApp OTP, no Admin button).
3. Added `src/app/auth/role-select.tsx` (Seeker vs Worker onboarding with Full Name, Age, Username, Mobile Number, and Worker Trade/Specialty + `Pending Verification` status) + booking phone guard in `(seeker)/request.tsx`.
4. Enforced strict `profiles.role` routing in `src/app/_layout.tsx` & `src/app/index.tsx`, removed Seeker ↔ Worker role switcher everywhere, and locked `(admin)/verifications.tsx` to PC Web with Sign Out & cross-platform approval modal.

---

### Phase 2 — Worker 4-Document Verification & Upgraded PC Admin Dashboard — *Implemented*
1. Created private Supabase Storage bucket `worker-verification-docs` with RLS (owner + admin read/write only) via `20261221120000_worker_verification_docs_and_admin_dashboard.sql`.
2. Added `police_clearance_path`, `nbi_clearance_path`, `residency_certificate_path`, `valid_id_path`, `rejection_reason`, and `documents_submitted_at` to `public.worker_profiles` + `worker_resubmit_verification()` RPC.
3. Built `src/app/(worker)/documents.tsx` using `expo-image-picker` (Camera/Gallery upload, signed-URL preview, lightbox, resubmission).
4. Upgraded PC Admin Portal (`src/app/(admin)/verifications.tsx`) with live stats, 3 tabs (Verification Queue, Manage Workers, Service Categories), 4-Document Inspector Modal with zoom, and required Rejection/Suspension reason input.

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
1. **Real-Time Messaging — *Implemented*:** `public.messages` table + participant RLS + Realtime (`20261221130000_realtime_messages.sql`), shared `ChatThreadScreen`, live Messages tabs, and direct Message buttons in Seeker & Worker Request Details.
2. **T-05 Ratings & Reviews:** `public.reviews` table (1 per `completed` request) + post-completion 1–5 star rating modal in `(seeker)/request-details.tsx` + live average rating in `worker_discovery` & Worker Dashboard.
3. **T-06 GPS, Distance & Service Mode:** Add `service_mode` (`home_service` | `visit_technician`), `expo-location` coordinates, distance badge on worker cards, and live location sharing while `on_the_way`.
4. **T-07 In-App Notifications:** `public.notifications` table populated by DB trigger on `service_requests.status` changes, displayed in the Notifications tab.

---

### Phase 5 — Defense Prep & Deployment (`T-08` – `T-10`)
1. **T-08:** Sync `Chapter1-3_RevisionDec3801.docx` (SDK 58 versions, updated ERD/Data Dictionary, 1-Tap Google Auth, 4 verification docs, remove leftover "Virtual Try-On" text).
2. **T-09:** Clean up remaining `npx expo lint` warnings/errors.
3. **T-10:** Build & test defense-ready APK/IPA via EAS (`npx eas-cli@latest build`).
