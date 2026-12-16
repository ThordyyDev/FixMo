# FixMo — UI Design References & Layout Direction

Tracks external UI/UX references (`docs/references/`) and the finalized interactive prototype from the **UI reference** chat (`2a40be61-2a62-4354-bee3-17aa588f0af6`).

---

## Reference Log

| Ref ID | Source / File | Target Screens | Status | Key Takeaways |
|---|---|---|---|---|
| **UI-01** | **Grab Reference** (`QG6UsnGSFIc`) | `(seeker)/scan.tsx`, `request.tsx`, Worker Profile | Analyzed | Dark full-screen scanner with corner brackets (`X`, `?`, Flash + Gallery), skeleton shimmers, sticky bottom CTA bar, 3-col profile stats + filterable reviews |
| **UI-02** | **MoveIT Reference** (`FZsxufdHTfU`) | `(seeker)/request.tsx`, `messages.tsx`, Location Picker | Analyzed | Map + centered pin + floating Back/GPS buttons + draggable bottom sheet (`Choose This Destination`), 2-tab `Chats`/`Notifications` pill switcher with red unread dots |
| **UI-03** | **FixMo Draft v4 Prototype** (`fixmo_complete_ui_v4.html`) | All Seeker & Worker screens | **Active Target** | FixMo Civic Cobalt (`#0C63E4`) + Ionicons + `theme.ts` typography, floating pill bottom bar with elevated animated cobalt-gradient AI Scan button, grouped `Barangay Tinago Desks` card, clean top-bar location/role pills |

---

## `UI-01` & `UI-02` — Grab & MoveIT Patterns to Apply

### 1. AI Camera Scanner (`src/app/(seeker)/scan.tsx`) — *Grab Scan Viewfinder*
- Dark full-screen camera/viewfinder with rounded **corner-bracket reticle** in the center.
- Top-left **Close (`X`)**, top-right **Help (`?`)**, bottom **Flash** toggle + **Gallery** picker button.
- Smooth transition into **Photo Capture Confirmation** (`Retake` / `Analyze with AI`) and confidence-threshold fallback pills.

### 2. Service Location & Booking (`src/app/(seeker)/request.tsx`) — *MoveIT Map + Grab Checkout*
- **Location Picker (T-06):** Full-screen map with centered pin, floating Back & GPS Recenter buttons, and rounded bottom sheet with saved Barangay Tinago spots + sticky `Confirm Location` pill button.
- **Booking Form:** Selectable **Service Mode** cards (*Home Service* vs. *Visit Technician*) with active cobalt border + **sticky bottom summary & `Confirm Service Request` CTA**.

### 3. Messages & Notifications (`(seeker)/messages.tsx`, `(worker)/messages.tsx`) — *MoveIT Messages*
- 2-tab pill switcher (`Chats` / `Notifications`), circular tinted icon badges, and red unread dot indicators.

### 4. Loading & Profiles (`src/components/`, Worker Discovery) — *Grab Polish*
- **Skeleton Shimmers:** Soft gray card/list skeletons during Supabase loads instead of blank spinners.
- **Worker Reviews (T-05):** Hero stats + filterable star review chips (`Highest rating`, `Written reviews`, `Photos`).

---

## `UI-03` — Finalized Design Direction from `UI reference` Chat (**Draft v4**)

- **Prototype File:** `C:\Users\Admin\.gemini\antigravity\brain\2a40be61-2a62-4354-bee3-17aa588f0af6\fixmo_complete_ui_v4.html`
- **Core Visual Decisions Locked:**
  - **Icons & Typography:** Use FixMo's exact **Ionicons** (zero emojis) and `Typography` scale from `src/constants/theme.ts`.
  - **Top Bar Pills:** Clean `Barangay Tinago, Cebu` location pill + role/mode pill.
  - **Grouped Community Card:** Grouped `Barangay Tinago Desks` card layout on Seeker Home.
  - **Floating Pill Bottom Navigation:** Floating rounded bottom bar featuring the **elevated cobalt-blue gradient AI Scan button** (`#3B82F6` → `#1D4ED8`) with subtle scale tap animation.
  - **Grab & MoveIT Additions:** Integrated cleanly into Draft v4 while preserving FixMo's `#F8F9FA` / `#FFFFFF` / `#0C63E4` Civic Cobalt identity.
