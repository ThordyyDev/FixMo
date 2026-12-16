# FixMo — End-to-End Application Workflows

> Production/defense architecture for **FixMo** (Barangay Tinago, Cebu City).
> **Important Rules:**
> - **No manual Sign Up form:** Primary entry is **1-Tap Google Sign-In** (with a lightweight Email Sign-In fallback for Admin/test accounts).
> - **No Seeker ↔ Worker role switching** in production. First-time users pick their fixed role (`seeker` or `worker`) once during onboarding, and routing strictly follows `public.profiles.role`.

---

## Workflow 1: 1-Tap Google Auth & Role-Based Entry

```mermaid
flowchart TD
    A["Launch FixMo"] --> B{"Authenticated Session?"}
    B -- "No" --> C["Welcome Screen: Continue with Google (or Email Fallback for Admin)"]
    C --> D["Supabase Auth Sign-In"]
    B -- "Yes" --> E["Check public.profiles"]
    D --> E

    E --> F{"Profile Exists?"}
    F -- "No (First-Time User)" --> G["1-Step Role Picker (Name & Avatar auto-filled from Google)"]
    G -- "Service Seeker" --> H["Create profiles (role: seeker)"] --> S["Route to /(seeker)"]
    G -- "Skilled Worker" --> I["Create profiles (role: worker) + worker_profiles (pending)"] --> W["Route to /(worker) 4-Doc Verification Setup"]

    F -- "Yes (Returning User)" --> R{"profiles.role"}
    R -- "seeker" --> S
    R -- "worker" --> W2["Route to /(worker)"]
    R -- "admin" --> AD["Route to /(admin)/verifications"]
```

---

## Workflow 2: Worker Onboarding & 4-Document Verification *(Worker ↔ Barangay Admin)*

```mermaid
flowchart TD
    W1["Worker Signs Up / Opens Verification Setup"] --> W2["Fill Worker Profile (Bio, Experience, Tinago Area) & Offered Trades"]
    W2 --> W3["Upload 4 Required Verification Documents"]

    W3 --> D1["1. Police Clearance"]
    W3 --> D2["2. NBI Clearance"]
    W3 --> D3["3. Certificate of Residency (Brgy. Tinago)"]
    W3 --> D4["4. Valid Government ID"]

    D1 & D2 & D3 & D4 --> W4["Upload to Private Storage Bucket (RLS: Owner + Admin only)"]
    W4 --> W5["Submit for Review (verification_status: pending)"]

    W5 --> A1["Barangay Admin Opens Verification Queue"]
    A1 --> A2["Inspect Worker Details + Preview All 4 Documents"]
    A2 --> A3{"Admin Decision"}

    A3 -- "Approve" --> A4["status: verified -> Visible in worker_discovery & Eligible for Leads"]
    A3 -- "Reject (with Reason)" --> A5["status: rejected -> Worker Re-uploads Corrected Docs"]
    A5 --> W3
    A3 -- "Suspend" --> A6["status: suspended -> Hidden from Discovery"]
```

---

## Workflow 3: Service Seeker Discovery, AI Camera Scan & Booking *(Seeker)*

```mermaid
flowchart TD
    S1["Seeker Home Dashboard"] --> S2{"How to Find Service?"}

    S2 -- "Browse Categories / Search" --> S5["Verified Worker Directory (worker_discovery)"]
    S2 -- "AI Camera Scan [T-03]" --> S3["Capture Photo / Pick from Gallery"]
    S3 --> S3a["Photo Capture Confirmation (Retake / Analyze with AI)"]
    S3a --> S3b["AI 4-Category Classifier (Plumbing, Electrical, Carpentry, Appliance)"]
    S3b --> S3c{"Confidence >= 75%?"}
    S3c -- "Yes" --> S5
    S3c -- "No (Fallback)" --> S3d["Show Suggested Category Pills -> User Confirms"] --> S5

    S5 --> S6["Filter by Category, Availability, Rating [T-05], Distance [T-06]"]
    S6 --> S7["Select Verified Worker & Fill Service Request"]
    S7 --> S8["Attach Photo + Address + Schedule + Service Mode (Home / Visit [T-06])"]
    S8 --> S9["Submit Service Request (status: pending)"]
```

---

## Workflow 4: Active Job Lifecycle, Coordination & Feedback *(Worker ↔ Seeker)*

```mermaid
flowchart TD
    J0["New Request (status: pending)"] --> J1{"Decision"}

    J1 -- "Seeker Cancels" --> C1["status: cancelled (Closed)"]
    J1 -- "Worker Declines" --> C2["status: rejected (Closed)"]
    J1 -- "Worker Accepts" --> J2["status: accepted"]

    J2 --> J3["Worker Opens Job Order Details (Client Info, Photo, Address)"]
    J3 --> J4["Mark On the Way (status: on_the_way)"]
    J4 --> J5["Mark Arrived (status: arrived)"]
    J5 --> J6["Start Service (status: in_service)"]
    J6 --> J7["Complete Job (status: completed)"]

    %% Parallel Coordination
    J2 -. "Real-Time Chat [T-04] & Call" .-> J6
    J4 -. "Live Location [T-06] & Status Notifications [T-07]" .-> J5

    %% Post-Service Feedback
    J7 --> R1["Seeker Submits 1-5 Star Rating & Review [T-05]"]
    R1 --> R2["Save to public.reviews -> Update Worker Rating & Completed Count"]
```
