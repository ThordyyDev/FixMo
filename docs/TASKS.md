# FixMo — Roadmap & Tasks

## 1. Development Roadmap

| Feature | Status | Priority |
|---|---|---|
| Authentication (Email Sign Up / Sign In) | Implemented | — |
| Worker verification (Admin queue & RPC) | Implemented | — |
| Worker discovery & search | Implemented | — |
| Service requests (Create & view) | Implemented | — |
| Draft v4 UI Redesign (Theme, Auth, Floating Tab Bars, Seeker & Worker UI) | Implemented | — |
| Worker job lifecycle (Accept / Decline / Statuses / Details) | Implemented *(verified live)* | — |
| Seeker request cancel | Implemented *(T-02)* | — |
| 1-Tap Google Auth, Role Picker, Onboarding & strict routing (no switcher) | Implemented *(T-03C)* | — |
| Worker 4-document verification (Police, NBI, Residency, Valid ID) | Implemented | — |
| Upgraded PC Admin Dashboard (4-Doc Inspector, Rejection Reasons, Manage Workers, Categories) | Implemented | — |
| Real-time messaging (Supabase Realtime) | Implemented | — |
| AI diagnostic scan (Camera & 4-category ML) | Implemented *(Gemini Vision Edge Function)* | — |
| Ratings and reviews | Implemented | — |
| GPS, distance & service mode (Home / Visit) | Implemented | — |
| In-app notifications | Implemented | — |
| Username / social login (confirm scope) | Not implemented | Low |
| Deployment (EAS build / defense-ready build) | Pending | High |

### Current Position
- **Foundation:** Auth (Google OAuth + Email), Role Onboarding (`role-select.tsx`), strict DB role routing (role switcher removed), PC-only Admin Dashboard, Worker 4-Document Upload, Real-Time Messaging, Draft v5 UI/UX & Motion, Ratings & Reviews, GPS / Distance / Service Mode & Live Tracking, In-App Notifications Center, worker discovery, request creation, worker lifecycle, seeker cancel, and Expo SDK 58 are complete.
- **Up Next:** **Real Camera & 4-Category AI Diagnostic Scan** → **Thesis Manuscript Sync & Deployment**.

---

## 2. Detailed Feature Status
| Feature / Module | File(s) | Status | Notes |
|---|---|---|---|
| Auth (Google OAuth + Email Sign Up / Sign In) | `src/components/AuthScreen.tsx`, `src/contexts/AuthContext.tsx` | **Implemented** | 100% free Google OAuth + Email/Password via Supabase Auth |
| First-Time Role Onboarding | `src/app/auth/role-select.tsx` | **Implemented** | Seeker vs Worker (never Admin), Name/Age/Username/Phone + Worker specialties |
| Strict Role Routing & PC-Only Admin | `src/app/_layout.tsx`, `src/app/index.tsx`, `src/app/(admin)/verifications.tsx` | **Implemented** | Strict `profiles.role` routing, switcher removed, Admin locked to PC Web |
| Admin Worker Verification & PC Dashboard | `src/app/(admin)/verifications.tsx`, `src/services/admin.ts` | **Implemented** | Live stats, 3 tabs (Queue, Manage Workers, Categories), 4-Doc Inspector Modal + zoom, Rejection/Suspension reasons |
| Worker 4-Document Upload & Resubmission | `src/app/(worker)/documents.tsx`, `src/services/workerDocuments.ts` | **Implemented** | Police Clearance, NBI Clearance, Certificate of Residency, Valid ID uploaded to private `worker-verification-docs` bucket |
| Worker Profile & Services | `src/app/(worker)/profile.tsx`, `workerProfile.ts`, `workerServices.ts` | **Implemented** | Bio, experience, area, availability, services |
| Verified Worker Discovery | `src/app/(seeker)/search.tsx`, `src/services/workerDiscovery.ts` | **Implemented** | Uses `worker_discovery` view + filters |
| Create & View Requests | `src/app/(seeker)/request.tsx`, `requests.tsx`, `request-details.tsx` | **Implemented** | Inserts `service_requests` in Supabase |
| Worker Job Lifecycle Actions | `src/app/(worker)/requests.tsx`, `src/services/serviceRequests.ts` | **Implemented** *(Accept verified live)* | Wired Accept/Decline/Status mutations + `20261214120000` RLS migration |
| Seeker Request Cancel / Confirm | `src/app/(seeker)/request-details.tsx` | **Implemented** | Wired seeker `cancelled` mutation + confirmation modal |
| AI Diagnostic Scan & Camera | `src/app/(seeker)/scan.tsx`, `src/services/aiScan.ts`, `supabase/functions/classify-repair/index.ts` | **Implemented** | Live `CameraView` + Gallery, `diagnostic-photos` Storage, Gemini Vision 4-category classification, `< 75%` fallback pills |
| Real-Time Messaging | `src/app/(seeker)/messages.tsx`, `src/app/(worker)/messages.tsx`, `src/app/(seeker)/chat.tsx`, `src/app/(worker)/chat.tsx`, `src/components/ChatThreadScreen.tsx`, `src/services/messages.ts` | **Implemented** | Live Supabase `messages` table + participant RLS + Supabase Realtime + quick-reply chips |
| In-App Notifications | `public.notifications`, `src/services/notifications.ts`, `NotificationCenterSheet.tsx`, `(seeker)/index.tsx`, `(worker)/index.tsx` | **Implemented** | Automatic DB triggers + live Realtime Bell badge + All/Unread + deep-linking |
| Ratings & Reviews | `public.reviews`, `src/services/reviews.ts`, `RatingPromptCard.tsx`, `(seeker)/worker-profile.tsx`, `(seeker)/search.tsx`, `(worker)/index.tsx` | **Implemented** | 1–5★ rating + dynamic tags after Completed + live averages & reviews |
| Location / Service Mode / Live Tracking | `expo-location`, `src/services/location.ts`, `(seeker)/request.tsx`, `(seeker)/request-details.tsx`, `(worker)/request-details.tsx` | **Implemented** | Home Service / Visit Technician, GPS Pin Picker, distance badges, live GPS while On the Way |
| Expo SDK 58 Upgrade | `package.json`, `app.json`, `_layout.tsx`, `TextInput.tsx` | **Implemented** | Upgraded from SDK 57; `typecheck` passes |

---

## 3. Prioritized Development Checklist

### P1 — Core Functional Completion (Thesis Must-Haves)
- [x] **T-01: Worker Job Lifecycle Mutations** (`src/app/(worker)/requests.tsx`, `src/services/serviceRequests.ts`)
  - Wired Accept (`accepted`), Decline (`rejected`), and progress (`on_the_way` → `arrived` → `in_service` → `completed`) to Supabase + applied `20261214120000_service_requests_lifecycle_update_rls.sql`. Verified **Accept Job** live (`HTTP 200`).
- [x] **T-02: Seeker Request Actions** (`src/app/(seeker)/request-details.tsx`, `src/services/serviceRequests.ts`)
  - Wired seeker `cancelled` status update with cross-platform confirmation modal and RLS enforcement on `pending` requests.
- [x] **T-03: Real Camera & 4-Category AI Scan** (`src/app/(seeker)/scan.tsx`, `src/services/aiScan.ts`, `supabase/functions/classify-repair/index.ts`)
  - Installed `expo-camera` (SDK 58) + `diagnostic-photos` Storage bucket migration.
  - Built live `CameraView` viewfinder (Flash torch + Shutter + Gallery) + Photo Confirmation (`Retake` / `Analyze with AI`).
  - Created `classify-repair` Supabase Edge Function calling Gemini Vision (`gemini-2.5-flash`) for all 4 categories with `< 75%` confidence fallback pills and auto-attachment into Request Service.
- [x] **T-03B: Worker 4-Document Verification Upload & Upgraded PC Admin Dashboard** (`(worker)/documents.tsx`, `(worker)/profile.tsx`, `(admin)/verifications.tsx`, Supabase Storage)
  - Installed `expo-image-picker`, created private Storage bucket `worker-verification-docs` + `20261221120000_worker_verification_docs_and_admin_dashboard.sql`, built 4-document upload & resubmission UI for Workers, and upgraded PC Admin Dashboard with live stats, 3 tabs (Verification Queue, Manage Workers, Service Categories), 4-Document Inspector Modal with zoom, and required Rejection/Suspension reason input.
- [x] **T-03C: 1-Tap Google Auth, First-Time Role Onboarding, Strict Routing & PC-Only Admin** (`AuthScreen.tsx`, `AuthContext.tsx`, `role-select.tsx`, `_layout.tsx`, `verifications.tsx`)
  - Installed `expo-web-browser` + `expo-auth-session`, wired 100% free Google OAuth + Email/Password, added `age` migration (`20261216130000_add_profile_age_column.sql`), built Seeker/Worker Role Onboarding (`role-select.tsx`), added booking phone guard in `(seeker)/request.tsx`, enforced strict `profiles.role` routing with role switcher removed, added Pending Verification banner on `(worker)/index.tsx`, and locked Admin Portal to PC Web with Sign Out & cross-platform approval modal.
- [x] **T-04: Real-Time Messaging** (`(seeker)/messages.tsx`, `(worker)/messages.tsx`, `(seeker)/chat.tsx`, `(worker)/chat.tsx`, `ChatThreadScreen.tsx`, `messages.ts`)
  - Created `public.messages` table + participant RLS + Realtime publication (`20261221130000_realtime_messages.sql`), replaced static sample conversations with live Active/Completed chat lists, built shared live `ChatThreadScreen` with quick-reply chips, and wired direct Message buttons in both Seeker & Worker Request Details.

### P2 — Thesis Scope Alignment
- [x] **T-05: Ratings & Reviews System**
  - Created `public.reviews` + RLS (`20261221160000_reviews_gps_service_mode_and_notifications.sql`), `RatingPromptCard` (1–5★ + dynamic tags), `Rate Service ★` fallback on Completed tab, and live ratings/reviews on Find a Worker, Public Worker Profile, and Worker Dashboard.
- [x] **T-06: Location-Based Services, Service Mode & Live Tracking**
  - Installed `expo-location`, added `service_mode` (`home_service` | `visit_technician`) + GPS coordinate columns, built MoveIT-style Pin Location + Use My GPS sheet in `(seeker)/request.tsx`, distance badges in `(seeker)/search.tsx` & `(seeker)/worker-profile.tsx`, and live GPS tracking card while `on_the_way` with automatic worker GPS updates.
- [x] **T-07: In-App Notifications Center**
  - Created `public.notifications` + 4 automatic DB triggers + Realtime, built `NotificationCenterSheet` (All / Unread + Mark all read + deep-linking) wired to the top-right Bell on both Seeker Home and Worker Dashboard.

### P3 — Verification & Polish
- [ ] **T-08: Thesis Manuscript Sync** (`Chapter1-3_RevisionDec3801.docx`)
  - Update SDK 57 → SDK 58 in Tables 3.11–3.12, align Data Dictionary (Table 3.10) with actual schema, remove leftover "Virtual Try-On" text.
- [ ] **T-09: ESLint Cleanup** (`npx expo lint`)
  - Resolve pre-existing lint errors/warnings before final defense build.

---

## 4. Current Task & Next Priority
- **Current Task:** Completed **Ratings & Reviews**, **GPS / Distance / Service Mode & Live Tracking**, and **In-App Notifications Center**.
- **Recommended Next Task:** **Real Camera & 4-Category AI Diagnostic Scan** (the final remaining core app feature before Thesis Sync & Deployment).
