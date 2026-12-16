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
| 1-Tap Google Auth, Role Picker & strict routing (no switcher) | Not implemented | High |
| Worker 4-document verification (Police, NBI, Residency, Valid ID) | Partial *(queue built, doc upload missing)* | High |
| AI diagnostic scan (Camera & 4-category ML) | Simulated | High |
| Real-time messaging | Placeholder | High |
| Ratings and reviews | Not implemented | High |
| GPS, distance & service mode (Home / Visit) | Not implemented | High |
| In-app notifications | Not implemented | Medium |
| Username / social login (confirm scope) | Not implemented | Low |
| Deployment (EAS build / defense-ready build) | Pending | High |

### Current Position
- **Foundation:** Auth, roles, worker discovery, request creation, admin verification, and Expo SDK 58 are complete.
- **Up Next:** Complete core thesis workflows in order → **Real AI Scan (`T-03`)** → **Messaging (`T-04`)** → **Ratings (`T-05`)** → **GPS / Service Mode (`T-06`)** → **Deployment**.

---

## 2. Detailed Feature Status
| Feature / Module | File(s) | Status | Notes |
|---|---|---|---|
| Auth (Email Sign Up / Sign In) | `src/components/AuthScreen.tsx`, `src/contexts/AuthContext.tsx` | **Implemented** | Email + password via Supabase Auth |
| Username / Social Login | `src/components/AuthScreen.tsx` | **Missing** | Mentioned in Ch. 3; confirm thesis scope |
| Role Context & Route Guards | `src/app/_layout.tsx`, `src/contexts/RoleContext.tsx` | **Implemented** | Seeker / Worker / Admin routing |
| Admin Worker Verification | `src/app/(admin)/verifications.tsx`, `src/services/admin.ts` | **Implemented** | Queue + `admin_update_worker_verification` RPC |
| Worker Profile & Services | `src/app/(worker)/profile.tsx`, `workerProfile.ts`, `workerServices.ts` | **Implemented** | Bio, experience, area, availability, services |
| Verified Worker Discovery | `src/app/(seeker)/search.tsx`, `src/services/workerDiscovery.ts` | **Implemented** | Uses `worker_discovery` view + filters |
| Create & View Requests | `src/app/(seeker)/request.tsx`, `requests.tsx`, `request-details.tsx` | **Implemented** | Inserts `service_requests` in Supabase |
| Worker Job Lifecycle Actions | `src/app/(worker)/requests.tsx`, `src/services/serviceRequests.ts` | **Implemented** *(Accept verified live)* | Wired Accept/Decline/Status mutations + `20261214120000` RLS migration |
| Seeker Request Cancel / Confirm | `src/app/(seeker)/request-details.tsx` | **Implemented** | Wired seeker `cancelled` mutation + confirmation modal |
| AI Diagnostic Scan & Camera | `src/app/(seeker)/scan.tsx` | **Simulated** | 3 static presets + `setTimeout`; no camera or Appliance Repair |
| Real-Time Messaging | `src/app/(seeker)/messages.tsx`, `src/app/(worker)/messages.tsx` | **Simulated** | Hardcoded arrays; no `messages` table or Realtime |
| In-App Notifications | — | **Missing** | Mentioned in Ch. 3 UI/module specs |
| Ratings & Reviews | — | **Missing** | Required by Ch. 1 Scope & Table 3.15 |
| Location / Service Mode / Map | `service_requests` (`service_address` text) | **Missing** | Ch. 1 & 3 mention home/workshop mode, LBS, live tracking |
| Expo SDK 58 Upgrade | `package.json`, `app.json`, `_layout.tsx`, `TextInput.tsx` | **Implemented** | Upgraded from SDK 57; `typecheck` passes |

---

## 3. Prioritized Development Checklist

### P1 — Core Functional Completion (Thesis Must-Haves)
- [x] **T-01: Worker Job Lifecycle Mutations** (`src/app/(worker)/requests.tsx`, `src/services/serviceRequests.ts`)
  - Wired Accept (`accepted`), Decline (`rejected`), and progress (`on_the_way` → `arrived` → `in_service` → `completed`) to Supabase + applied `20261214120000_service_requests_lifecycle_update_rls.sql`. Verified **Accept Job** live (`HTTP 200`).
- [x] **T-02: Seeker Request Actions** (`src/app/(seeker)/request-details.tsx`, `src/services/serviceRequests.ts`)
  - Wired seeker `cancelled` status update with cross-platform confirmation modal and RLS enforcement on `pending` requests.
- [ ] **T-03: Real Camera & 4-Category AI Scan** (`src/app/(seeker)/scan.tsx`)
  - Install SDK 58-compatible `expo-camera` / `expo-image-picker` via `npx expo install`.
  - Add camera capture + gallery upload + Photo Confirmation screen.
  - Connect to a real vision classification endpoint/Edge Function for all 4 categories (`Plumbing`, `Electrical Repair`, `Carpentry`, `Appliance Repair`) with confidence-threshold fallback.
- [ ] **T-03B: Worker 4-Document Verification Upload & Admin Viewer** (`(worker)/profile.tsx`, `(admin)/verifications.tsx`, Supabase Storage)
  - Add private Storage bucket (`worker-verification-docs`) + document tracking for **Police Clearance**, **NBI Clearance**, **Certificate of Residency**, and **Valid ID**, plus Admin document preview & rejection reason.
- [ ] **T-03C: 1-Tap Google Auth, First-Time Role Picker & Strict Routing** (`AuthScreen.tsx`, `_layout.tsx`, `AuthContext.tsx`)
  - Wire **Continue with Google** via Supabase Auth (`expo-web-browser` / `expo-auth-session`), keep a compact Email fallback for Admin/testing, show a 1-step **Seeker vs. Worker** picker on first login, route strictly by `profiles.role`, and remove/hide the dev role switcher.
- [ ] **T-04: Real-Time Messaging** (`(seeker)/messages.tsx`, `(worker)/messages.tsx`)
  - Create `messages` table + RLS scoped to `service_requests` participants, add thread screen, and enable Supabase Realtime.

### P2 — Thesis Scope Alignment
- [ ] **T-05: Ratings & Reviews System**
  - Create `reviews` table + RLS, add post-completion rating UI in `(seeker)/request-details.tsx`, and display average rating in `worker_discovery` / worker cards.
- [ ] **T-06: Location-Based Services & Service Mode**
  - Clarify scope with thesis: add `service_mode` (`home_service` / `visit_technician`), coordinates/distance matching, or live tracking if required for defense.
- [ ] **T-07: Notifications**
  - Add in-app request/status notifications (or scope confirmation).

### P3 — Verification & Polish
- [ ] **T-08: Thesis Manuscript Sync** (`Chapter1-3_RevisionDec3801.docx`)
  - Update SDK 57 → SDK 58 in Tables 3.11–3.12, align Data Dictionary (Table 3.10) with actual schema, remove leftover "Virtual Try-On" text.
- [ ] **T-09: ESLint Cleanup** (`npx expo lint`)
  - Resolve pre-existing lint errors/warnings before final defense build.

---

## 4. Current Task & Next Priority
- **Current Task:** Completed **T-02** (Seeker Request Cancel).
- **Recommended Next Task:** **T-03 (Real AI Camera Scan)** — add camera/gallery capture + 4-category AI classification in `src/app/(seeker)/scan.tsx`.
