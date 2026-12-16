# FixMo — Project Overview

## 1. Concept & Objectives
**FixMo** is a mobile-based, camera-driven AI image classification and service-matching application (BSIT thesis/capstone, **Barangay Tinago, Cebu City**).

- **General Objective:** Help service seekers identify appropriate repair/service categories using camera-based AI image classification and connect them with verified local skilled workers.
- **Core AI Scope:** Classifies repair images into **4 predefined categories** (`Plumbing`, `Electrical Repair`, `Carpentry`, `Appliance Repair`) with a confidence-threshold fallback. It is **decision support only** (no automated technical diagnosis, price estimation, or autonomous decision-making).
- **Evaluation Criteria (ISO/IEC 25010):** Functional Suitability, Usability, Performance Efficiency, Reliability, Security, and Compatibility.

---

## 2. Thesis Scope & Requirements
| Area | Thesis Requirement (Chapters 1–3) | Current Codebase Alignment |
|---|---|---|
| **Platform** | Native Android/iOS mobile app | Aligned (`expo-router`, Android/iOS) |
| **User Roles** | Service Seeker, Skilled Worker, Barangay Admin | Aligned (`seeker`, `worker`, `admin`) |
| **Worker Verification** | Admin review & approval of skilled workers | Implemented (`(admin)/verifications.tsx` + RPC) |
| **Worker Discovery** | Search/filter verified workers by category & area | Implemented (`worker_discovery` view) |
| **Service Requests** | Create, view, accept/decline, track lifecycle | Creation/viewing done; lifecycle mutations pending |
| **AI Image Scan** | Capture/upload photo → 4-category AI + threshold | Simulated (3 static presets, no camera/ML yet) |
| **Messaging & Alerts** | Real-time seeker–worker chat & notifications | Placeholder UI only |
| **Ratings & Reviews** | Post-service seeker ratings & reviews for workers | Missing (schema + UI needed) |
| **Location / Mode** | Home service vs. visit technician, LBS/distance, live tracking | Text `service_area` / `service_address` only |
| **Auth Extras** | Username login & social sign-in mentioned in Ch. 3 | Email/password only (`AuthScreen.tsx`) |

---

## 3. User Roles
| Role | Routes | Primary Responsibilities |
|---|---|---|
| `seeker` | `src/app/(seeker)/` | Browse categories, run AI scan, search verified workers, create/track requests, message workers, rate completed jobs. |
| `worker` | `src/app/(worker)/` | Manage worker profile & offered services, toggle availability, accept/decline & update job statuses, message seekers. |
| `admin` | `src/app/(admin)/` | Review pending worker profiles and approve, reject, or suspend accounts (`verifications.tsx`). |

- **Mode Switching (Dev/Test Only):** `RoleProvider` (`src/contexts/RoleContext.tsx`) currently provides an in-memory Seeker ↔ Worker switcher **for testing only**. In the production/defense app, there is **no role switching** — users choose `seeker` or `worker` at registration, and routing strictly follows `public.profiles.role` (`seeker` | `worker` | `admin`).
- **Worker Verification Requirements:** Workers must submit 4 documents for Barangay Admin approval: **Police Clearance**, **NBI Clearance**, **Certificate of Residency**, and **Valid Government ID**.

---

## 4. Technology Stack
| Layer | Current Implementation (`package.json`) |
|---|---|
| **Framework** | Expo SDK `^58.0.0`, React Native `0.88.1`, React `19.3.0`, TypeScript `~6.0.3` |
| **Navigation** | `expo-router` `~58.0.35` (`src/app/`) |
| **Backend & DB** | `@supabase/supabase-js` `^2.117.2` (Auth, PostgreSQL, PostgREST, RLS, RPCs) |
| **Storage & Icons** | `@react-native-async-storage/async-storage` `2.2.0`, `@expo/vector-icons` `^15.0.2` |
| **Run / Test** | `npx expo start --clear --tunnel ngrok` (Expo Go), `npm run typecheck`, `npx expo lint` |

---

## 5. Essential Architecture & Database Overview

### Folder Map
- `src/app/` — Expo Router screens only (`_layout.tsx`, `auth/`, `(seeker)/`, `(worker)/`, `(admin)/`, `design-system.tsx`).
- `src/components/` — Reusable UI primitives + `AuthScreen.tsx`, `ServiceCategoryCard.tsx`, `StatusBadge.tsx`, `SupabaseConnectionCard.tsx`.
- `src/services/` — Supabase client + typed domain services (`profile`, `serviceCategories`, `workerProfile`, `workerServices`, `workerDiscovery`, `serviceRequests`, `admin`).
- `src/contexts/` — `AuthContext.tsx`, `RoleContext.tsx`.
- `src/constants/theme.ts` & `src/types/index.ts` — Design tokens & domain models.
- `supabase/migrations/` — 4 SQL migrations for RLS, triggers, `worker_discovery`, and admin RPCs.

### Database Tables & Views (`public.*`)
| Object | Purpose | Key Notes |
|---|---|---|
| `profiles` | User profile (`id`, `username`, `full_name`, `phone`, `avatar_url`, `role`) | Role escalation blocked by `trg_enforce_profile_role_guard` |
| `worker_profiles` | Worker metadata (`bio`, `experience_years`, `service_area`, `availability_status`, `verification_status`) | Verification protected by `trg_enforce_worker_verification_guard` |
| `service_categories` | Active repair categories (`name`, `description`, `icon`, `is_active`) | RLS allows reading active categories |
| `worker_services` | Join table linking `worker_id` ↔ `category_id` + description | Verified-worker select policy enforced |
| `service_requests` | Bookings (`seeker_id`, `worker_id`, `category_id`, `status`, `service_address`, `preferred_schedule`, `image_path`) | Statuses: `pending`, `accepted`, `rejected`, `cancelled`, `on_the_way`, `arrived`, `in_service`, `completed` |
| `worker_discovery` | `security_barrier` view of verified workers | Read-only discovery for seekers |
| **RPCs** | `is_admin()`, `admin_update_worker_verification(...)` | Protected admin verification queue |
