# FixMo V2 — Mobile UI/UX Design Research & Visual Directions

**Prepared by:** Senior UI/UX Researcher (Subagent 1)  
**Branch:** `redesign/fixmo-v2`  
**Selected Direction:** **Direction A — Premium Modern Utility ("Civic Precision")** *(Approved by User at Phase 2 Checkpoint)*  
**Scope:** Grounded mobile UI/UX research, reference matrix, three materially distinct visual directions, and final recommendation for **FixMo** (Barangay Tinago, Cebu City — Service Seekers & Verified Skilled Technicians).  
**Context Grounding:** Informed by [UI_DESIGN_AUDIT.md](file:///c:/Users/Admin/OneDrive/Desktop/Projects/FixMo/UI_DESIGN_AUDIT.md), [PROJECT.md](file:///c:/Users/Admin/OneDrive/Desktop/Projects/FixMo/docs/PROJECT.md), and [UI_DESIGN.md](file:///c:/Users/Admin/OneDrive/Desktop/Projects/FixMo/docs/UI_DESIGN.md).

---

## Executive Context: Who FixMo Serves & What Must Change

FixMo connects **Barangay Tinago, Cebu City residents** (Service Seekers) with **Barangay-verified skilled technicians** (Plumbing, Electrical Repair, Carpentry, Appliance Repair) through:
- **AI Camera Damage Scan** (4-category decision support with confidence fallback)
- **Map-First Booking & Live OSRM GPS Tracking** (`pending` → `accepted` → `on_the_way` → `arrived` → `in_service` → `completed`)
- **4-Document Barangay Verification** (Police Clearance, NBI Clearance, Certificate of Residency, Valid Government ID)
- **Real-Time Chat & Post-Service Ratings**

The internal audit ([UI_DESIGN_AUDIT.md](file:///c:/Users/Admin/OneDrive/Desktop/Projects/FixMo/UI_DESIGN_AUDIT.md)) identified five systemic weaknesses that this research directly addresses:
1. **Inconsistent Modal / Confirmation Grammar:** Legacy centered white `Modal` popups clash with FixMo's swipeable `ConfirmBottomSheet`.
2. **Card Soup in Worker Mode & Request Lists:** Nested bordered boxes, competing status pills, and divider lines create visual fatigue.
3. **Inconsistent Safe-Area & Bottom Tab Clearance:** Hardcoded top padding (`paddingTop: 52`) and tight bottom padding (`40px`) risk clipping behind notches and the `~76–82px` floating tab bar.
4. **Surface & Shape Drift:** Mixing `4px`, `10px`, `14px`, `18px`, and `9999px` radii on the same card without `borderCurve: 'continuous'`.
5. **Hidden Inline Form Modals & White-on-White Collisions:** Profile screens render white cards on white backgrounds and hand-rolled form modals with inconsistent back icons (`arrow-back` vs `chevron-back`).

---

## Section 1: Research Reference Matrix

Every URL below comes directly from web research conducted in this session. No proprietary brand layouts or assets are copied; each entry extracts transferable UX principles and proposes an original FixMo adaptation.

| Source & URL | Applicable FixMo Screens / Components | Effective Design Principles | Strengths & Limitations | Recommended Original Adaptation for FixMo | Why It Improves FixMo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Grab — Dual-App Ecosystem & Map-First Booking / Live Tracking**<br>• [Grab Tech Blog (`engineering.grab.com`)](https://engineering.grab.com)<br>• [Grab Design & Small-Screen Principles](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGYdaMRYYDRtXlwqufkslm1f8EXyRlyq2i83zwExOD24-jO5PKnX9FiPL0UJLVJo659CrQ0ucIRXrZLv5yJ_nz_K9iURWvWkV8OI0gDSOlaJY6sVMU1_dkx9rFWI1KgjQjjokTgbPV4JMj50HjV5BQirjneF1AXQFZQ-d3jAihzOQOzUsM=)<br>• [Grab Driver Action Cards & Progressive Disclosure](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGESfFdOjzNbGVVi4eclrJSYi53CS2NLIIP79p9FjPn8d8kvPF_BlFgf1CZpE6ZyLqgw7VUj7-KwsfRkrKHu1TZf0WfUaPYqrZITRyUBsSvXbYOBi-VToJ8eR1XE9Mw4-dX-Tk=)<br>• [Grab Map-First Booking & Live Tracking Breakdown](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGW98vw-pxquVLwq6fXwAWkzo9uwCxCbjzfHl-SDhXHnvyhJOro0bIWbiaubTNImYAh9nownwF1FKt48UlySQp-os7n3PccyZV16X3UOFnIU0nv80nIJ2-WfzmROxZ4OFb8pxvbVpfeHgs_AcHANOMr2PQJBWX53lhWNbfXpX3yKEZn7zBpf4A=) | `(seeker)/request.tsx`, `(seeker)/request-details.tsx`, `(worker)/request-details.tsx`, `(worker)/index.tsx`, `ChatThreadScreen.tsx` | • **Progressive disclosure** across map → sheet → tracking states.<br>• **Thumb-zone optimization** for primary booking & call/chat actions.<br>• **Collapsible Action Cards** for worker/driver workflows.<br>• **Small-screen & budget-Android first** design for Southeast Asian urban users. | **Strengths:** Proven in SEA (including Cebu/Philippines), resilient on low-end Android phones and spotty mobile data.<br>**Limitations:** Super-app home grids can become cluttered if too many promo tiles compete above the fold. | Use responsive `useWindowDimensions()` map heights (`~31%` booking, `~38%` live tracking) paired with a single white bottom sheet containing status, ETA, worker/client row, and quick-chat bar. Keep Seeker Home focused on 4 repair categories + compact AI Scan banner + active job tracker. | Eliminates card soup on `(worker)/request-details.tsx`, fixes fixed-pixel map clipping on small Android screens, and matches familiar Filipino on-demand mental models. |
| **Uber Driver — Glanceable Dispatch & Online/Offline HUD**<br>• [Uber Driver UX Analysis (`medium.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGwhhRq1u5aU_3SmVWIS-3ukBnfzV7HSKsQjy5u8BdAJYw71Gu0tMlp833uRun39njzXgPCxI980zKGnOJzkk5paivtxYGUs2y_LoOiKgHQgRwr-AQUB-8ESi2Pz8KrARSb4sgOLUle8aLZvTllWpFju2BhCB_Hxat3ibALoj2A3u1oZq8oYZtTOA==) | `(worker)/index.tsx`, `(worker)/requests.tsx`, `ConfirmBottomSheet.tsx` | • **0.5-second glanceability** with high-contrast status hierarchy.<br>• **Unambiguous Online/Offline state toggle** with accidental-tap protection during active jobs.<br>• **Scannable Job Request Card** (category/task, location, client rating, single clear primary accept CTA).<br>• **Error-tolerant `≥48×48dp` touch targets** for field/outdoor use. | **Strengths:** Minimizes cognitive load for workers moving between jobs in bright outdoor light.<br>**Limitations:** Dark-mode-by-default map HUD is tailored to night driving rather than daytime household repair management. | Refactor `(worker)/index.tsx` hero to show **Avatar + Name + Rating**, **Verification Pill + Bell**, and **one unmistakable Online/Offline availability bar**—removing 3 redundant status labels. Flatten incoming lead cards so category, Purok/address, schedule, and Accept/Decline sit in a clear 3-tier scan order. | Solves the 5-element hero clutter on Worker Dashboard (audited at 5.6/10) and lets technicians toggle dispatch or accept jobs with one thumb outdoors. |
| **inDrive — Transparent Service Requests & Accessible Microcopy**<br>• [inDrive Request & Offer UX (`indrive.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQH69aeM7R8nR-zwFg00lfRjQnC4VAYPyWEC-amLy5GV6_LaO8SL99Oww-MRUjl9H1hXnhFmt0RHbyYkhuQgMNJvyt93VCNKdNRgLNDKfk0FXBHQ36HfQ1EkPbjTlorI_Uj0EycEhD41zXk_x6BEcwSHJxGTVXXHrjcl)<br>• [inDrive Accessibility & Non-Tech-Savvy Audit (`medium.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHJqRhN6xqYx4_dNwQ0eofO9OiQ01c5Ra9fHfzfKh63_nvM2Ra9yFb4c2PJ0OkGw-QbPNOJuxiNj-Ho29-tk0QPfPD_mRbxVSi2yEFAzEtKKIhL_ro6R3aTACtaCzpgvZRYtzL-V6bh5NInmojyz-T7O2zX__9jH2ATuls=) | `(seeker)/requests.tsx`, `(worker)/requests.tsx`, `(seeker)/scan.tsx`, `ConfirmBottomSheet.tsx` | • **High-transparency status & request cards** that foreground trust signals (rating, verification, distance) before commitment.<br>• **Clear escape hatches** (visible Cancel/Edit with confirmation).<br>• **Plain-language microcopy** designed for first-time or less tech-savvy residents. | **Strengths:** Reduces anxiety for everyday residents who rarely use complex software.<br>**Limitations:** Peer-to-peer bidding UI adds negotiation complexity that FixMo does not need (FixMo avoids price estimation/bidding per thesis scope). | Keep FixMo's request cards strictly transparent without bidding clutter: show category, plain-language status pill, flat inline worker/client row, and a single clear CTA row (`Track Live`, `Rate Service`, or `Cancel` → `ConfirmBottomSheet`). | Directly improves `(seeker)/requests.tsx` (5.8/10) and `(worker)/requests.tsx` (5.4/10) by reducing visual density and making actions obvious to all Barangay Tinago age groups. |
| **Airbnb DLS — Borderless Cards, Social Proof & Trust Profiles**<br>• [Airbnb DLS Principles (`design.google`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGgyvzRBg0se19w7CH9gZi3LvWPmSwpAgQfqmPKnJn_SHgUvu3WHIHlLAT_jZ7Tqls4jE5BMsTM98RoQ5DTkyVGALgmFKBKzuFtM5UPDJmf21HHqnB5ksEQWHDbRFZePz8v47-BGOztq5w=)<br>• [Airbnb Mobile UI/UX Patterns (`banani.co`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFGxUpW3rYIFz8hDSmIMepHBvt8CpPP9W-0Kx7AWicPefP-OyPamV5Jak_xzob6Fyx7SS6Z405TggsIT_UMj2pYb6oudxhKBDOGgdrtROP1iuLocpApP-GRcGoANPvjuzSY9Q==)<br>• [Airbnb Sticky CTA & Search Patterns (`superdesign.dev`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGO2QD1Lb-_rdtoVwx_5PArayfILHFifXdCSfaC2olQl4QHtfhb-FWlcOxYblvJwnleTRpw0c_m1S3WI_GKlfxmdcSLV7ahZneK44EEE0mzL6Aa-TZ_VlbVNTUXuIhXxFqDLzNl8W2a) | `(seeker)/search.tsx`, `(seeker)/worker-profile.tsx`, `(seeker)/profile.tsx`, `(worker)/profile.tsx`, `RatingPromptCard.tsx` | • **Whitespace and subtle borders over heavy drop shadows** to keep lists light.<br>• **Clean typography hierarchy** (bold primary title, muted metadata line, right-aligned `★ 4.9` anchor).<br>• **Tag-based review chips** and human-centered verified identity profiles.<br>• **Floating Map/List toggle** and **sticky bottom booking bar**. | **Strengths:** Industry gold standard for trust between strangers and calm, uncluttered browsing.<br>**Limitations:** Photo-dominant 80% image cards don't fit text-heavy repair tickets; FixMo needs compact avatar + credential rows instead. | Replace stacked nested boxes and mixed-radius pills on `(seeker)/search.tsx` worker cards with an inline metadata line (`★ 4.9 (12) · 50m away · Verified`) and unified rounded chips. Unbox empty review states on `worker-profile.tsx` and keep a crisp sticky bottom `Request Service` bar. | Eliminates badge overload in `search.tsx` (7.4/10) and elevates `worker-profile.tsx` and `RatingPromptCard.tsx` into trustworthy, calm social-proof surfaces. |
| **TaskRabbit & Thumbtack — Verified Pro Discovery & Credentials Hub**<br>• [TaskRabbit vs. Thumbtack Discovery UX (`jploft.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGQVSqH1qTSyC1mNQG64U39URA8iH5lDsRGrYe0KVrpPHf84TGIXj3fGwby3EqvbaFzOyKP7Ia5HumBysUJF_T4UywBryTp_WZDADanV1ONy0GHIfZuGvzTEbLWjHI7TITzE4gbACG7j40=)<br>• [TaskRabbit Trust & Badging (`taskrabbit.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFgx0Llpv98gskYVMiUJQzbmTpQTNcsMEkVPKJONBVQtwR__VdUx_IhSimYFs9JjDMh4-X9ls50sqZgoQi1l0AOunADffN1S_7Br9zh74kPvyY=)<br>• [Thumbtack Verification & Guarantee (`thumbtack.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGokpIqe_Q9STnJu80eHQZZKvwrAxQ5a2YdrtK7ZOUat6qsfaHBEqOjEbFhV1udYMPQ9ys7gyjDkvuDrf2r4FXmRKoln_aP84bZ4h9M8bX_Rv3P6g==) | `(seeker)/index.tsx`, `(seeker)/search.tsx`, `(seeker)/worker-profile.tsx`, `(worker)/documents.tsx` | • **Fast catalog-style discovery** (TaskRabbit) for discrete home repairs.<br>• **In-context credential visibility** (Thumbtack): surface background/Barangay clearance status directly on discovery cards and profile headers.<br>• **Seamless transition from discovery → booking → chat → milestone tracking**. | **Strengths:** Directly maps to home repair trust (letting a technician into your house).<br>**Limitations:** Multi-step lead-gen questionnaires (Thumbtack) add friction when a resident already used FixMo's AI Camera Scan. | Combine TaskRabbit's 1-tap category/AI-scan entry with Thumbtack's transparent **Barangay Verification Ledger** (showing verified Police/NBI/Residency/ID badge on worker profiles and clean upload status rows in `(worker)/documents.tsx`). | Makes FixMo's unique 4-document Barangay Tinago verification a visible, reassuring trust asset rather than buried backend metadata. |
| **Apple Human Interface Guidelines (iOS HIG)**<br>• [HIG: Tab Bars (`developer.apple.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG9yMEcam_2JhP2SAIU9mcW1Vd3Q7e9EwXusZ5FeqkK0YII-R9lxBi715vXMCMBuO6B6i19a98SOjpq2pS7WM8cYobrl1BVc7AS5GDYU7-uIAaMZ1OoBsmbHy-MOCff4dxlQzF_BQ44b2UxykYmZU35Ye3Z03mQpwHad1R8)<br>• [HIG: Sheets (`developer.apple.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQExVuHT_5t4U4P84cyU6CB51ChRRfZy_lBAK-xHhbQiye0q0LmjkliZSTxK46L48c3Ch7SeVSGHFkvsbSQKjTcVwsA5SRb0M3yVpUr_bLIpX3PfPY9ZeSYaMmRFiw8yyYNO0vYwxRx_H9ZvrnwAEh64GSef-InRgdeaHg==)<br>• [HIG: Typography (`developer.apple.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHokz0fPzixHKalp-u5VS-LlBKuYmpJsXwdkipXSHgg6kmwGS0YIphRS1B-WqqHNau_mKE3izwZ7qc1MpMN_thlX1BaBskHcQTGtwW8ptrF-GtYBugztnrz0UpOk7t_Z4mn2YReFI4bSh6tkwJmsGwxW-EH9OvAsbNdyFoK768=)<br>• [HIG: Layout & Safe Areas (`developer.apple.com`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHG0rwhEBYBVIiz7hK0dGiBtVX7O-nYg-CoKqrBlazx-0fKZloppFXyofD4Kubs3S4mFRiIKE9s5IydSuUyJ1OV4mPswejHA_cdz4mZ9EwW3cyoWvU6C8v1LeKmgDWJeNkmBhquAs0egp2ZrkAnYBj6JF6ytJ_dWFchYQ==) | `FloatingSeekerTabBar`, `FloatingWorkerTabBar`, `ConfirmBottomSheet`, `Header`, `Button`, `(seeker)/profile.tsx`, `(worker)/profile.tsx` | • **Sheets** for contextual forms & confirmations with swipe-down dismissal; **Alerts** only for rare critical interrupts.<br>• **Tab bars** strictly for top-level navigation (3–5 labeled items) with content scrolling cleanly underneath.<br>• **Dynamic Type resilience** (`≥11pt` min, regular–bold weights) & `≥44×44pt` touch targets.<br>• **Safe-area & inset-aware layouts** (never hardcode notch heights). | **Strengths:** Produces crisp, native-feeling hierarchy and predictable gestures.<br>**Limitations:** Pure iOS-only materials (e.g., native Liquid Glass blur) require cross-platform fallbacks in Expo Go & Web. | Migrate all 5 legacy centered `Modal` dialogs to swipeable `ConfirmBottomSheet`, convert Profile Edit from a cramped centered popup to a keyboard-safe bottom sheet, enforce `useSafeAreaInsets()` everywhere, and ensure `104px` scroll clearance above floating tab bars. | Fixes the single lowest-rated area in the audit (Legacy Modals at 3.5/10), removes hardcoded `paddingTop: 52`, and prevents tab-bar overlap across all screens. |
| **Material Design 3 (M3)**<br>• [M3: Bottom Sheets (`m3.material.io`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHBFKHCPqRldmYtN6tqdSN2-VSJWVDb4er80fUjuXo6CMOsdA7t7MAWYbwXd0S4u2pY7xj8piEcKbJdCyGdNtA0eV8rxb7NuQUCTIAdfnqRklr8bxPGFGv9r3sgypudLWRAIUMnxv62uafdXIYyHg==)<br>• [M3: Navigation Bar (`m3.material.io`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE1s9Z0NvM2vy51q6kPuIhNLhB9KSRLtoES57auPduDg08neltvUCvKRfGyp1f1g2hJTTE1NdwRGuevkyIDPvpItAuF_BpFZaFTfQqrYf6lWgpowJrMaPcp_0nBXGueBbp9sNUflwE0XkR_xGvewME=)<br>• [M3: Motion Physics (`m3.material.io`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGexmQqL-ZTUCjj8IdACcbu4rG1t84GNIJihUPYvGMsbQOgr3p4GvzhWPlWWpjbhIZk6JQ6RHDyJcYJrtLPbiMZVafHS_3UB4QzX4T3QxNCYZ0YJL2B5wGz3MhTPZKYRFALMsRmBSZQfeCclAlGxEcl)<br>• [M3: Accessibility & 48dp Touch Targets (`md3.io`)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHuOIlYLzTF4wm8DxZvA_cJvMCnwvFfARdhC3uJKmbWpwHdxqhgrCnx-IHXxlrSN6B5-xdzGr4wMKZLiqV4ekuiHhFxIboRpWDBHEJPGh9oUaKoji_yMYcf) | All interactive controls (`Button`, `TextInput`, `StatusBadge`, `ConfirmBottomSheet`, Tab Bars, `messages.tsx`) | • **Universal `48×48dp` minimum touch targets** with `≥8dp` separation.<br>• **WCAG 2.2 Level AA contrast** (`≥4.5:1` body text, `≥3:1` UI/large text).<br>• **Bottom sheet drag-handle 48dp hit zone** + backdrop/button dismissal.<br>• **Standard vs. Expressive motion**: restrained, snappy springs for utilitarian workflows.<br>• **Active pill + outlined-to-filled icon** state on nav bars. | **Strengths:** Ideal for FixMo's predominantly Android user base in Cebu while harmonizing cleanly with iOS.<br>**Limitations:** Overly bouncy M3 Expressive motion can feel distracting in urgent repair flows if not restrained. | Enforce `48dp` hit areas on all icon buttons, close buttons, and dialog actions; give `ConfirmBottomSheet` a `48dp` drag-handle hit zone + scrim tap + explicit secondary button; use M3 **Standard** restrained spring motion (`scale 0.97` + subtle haptic tick) for controls and tab switches. | Guarantees Android + iOS accessibility compliance (aligned with ISO/IEC 25010 Usability) and eliminates cramped buttons and harsh modal transitions. |

---

## Section 2: Three Materially Distinct Visual Directions

To avoid superficial "re-skinning," the three directions below differ fundamentally in **spatial architecture, surface/elevation strategy, typography mood, navigation structure, and component grammar**.

---

### Direction A — Premium Modern Utility ("Civic Precision")

#### 1. Design Philosophy
Built around **speed, clarity, and civic trust**. Direction A treats home repair like a high-reliability urban utility (blending Grab's map-first dispatch clarity, Uber Driver's glanceable telemetry, and Apple HIG's calm sheet grammar). Every screen answers one primary question above the fold, using cool daylight surfaces paired with deep navy contrast anchors only where high-focus orientation is needed (Auth, Worker Dispatch Header, AI Scan viewfinder).

#### 2. Visual Identity
- **Spatial Architecture:** Map-first & sheet-layered. Active booking/tracking screens lead with a responsive full-bleed map (`31%–38%` height) beneath a single continuous-curve white sheet (`borderTopLeftRadius: 24`, `borderTopRightRadius: 24`). List and settings screens use a cool tinted canvas (`#F4F7FB`) so crisp white grouped containers lift off the page without heavy borders.
- **Surface Strategy:** Two-tier tonal separation (`#F4F7FB` canvas → `#FFFFFF` elevated surfaces) with `1px` hairlines (`#E4E7EC`) and whisper-soft elevation (`shadowOpacity: 0.06`, `elevation: 2`). Zero nested gray boxes inside white cards.
- **Shape & Motion:** Unified continuous corners (`borderCurve: 'continuous'`): `12px` inputs/buttons, `16px` cards, `24px` sheets, `9999px` badges/pills. Restrained M3 Standard spring physics (`0.97` press scale) + light haptic ticks on tab/segment switches.

#### 3. Exact Semantic Color Palette (WCAG 2.2 AA Verified)
| Role | Token | Hex | Contrast Check & Usage |
| :--- | :--- | :--- | :--- |
| Canvas | `background` | `#F4F7FB` | Cool civic slate canvas; separates grouped white cards cleanly. |
| Primary Surface | `surface` | `#FFFFFF` | Cards, bottom sheets, grouped settings rows. |
| Subtle Surface | `surfaceMuted` | `#EEF2F6` | Recessed input fills inside white sheets, segmented control track. |
| Hero / Dark Anchor | `heroDark` | `#0B1528` | Auth hero, Worker online header, ToastBanner (`#FFFFFF` text = **18.0:1 AAA**). |
| Primary Accent | `accent` | `#2563EB` | Primary CTAs, active tabs, map route polyline (`#FFFFFF` text = **5.17:1 AA**). |
| Accent Pressed / Tint | `accentDark` / `accentLight` | `#1D4ED8` / `#EFF6FF` | Pressed state (**6.7:1**) / active pill tint (`#1D4ED8` on `#EFF6FF` = **6.1:1 AA**). |
| Primary Text | `textPrimary` | `#101828` | Headings & primary values (**17.8:1** on `#FFFFFF`, **16.4:1** on `#F4F7FB`). |
| Secondary Text | `textSecondary` | `#475467` | Metadata, labels, descriptions (**7.5:1** on `#FFFFFF`, **6.9:1** on `#F4F7FB`). |
| Tertiary Text | `textTertiary` | `#667085` | Placeholders, timestamps (**4.8:1** on `#FFFFFF` AA). |
| Hairline / Strong Border | `border` / `borderStrong` | `#E4E7EC` / `#D0D5DD` | Card dividers & input outlines. |
| Success | `success` / `successLight` | `#067647` / `#ECFDF3` | Verified pro, online, completed (**5.6:1 AA** text-on-tint). |
| Warning | `warning` / `warningLight` | `#B54708` / `#FFFAEB` | Pending verification, en route (**5.8:1 AA** text-on-tint). |
| Error / Destructive | `error` / `errorLight` | `#B42318` / `#FEF3F2` | Decline, cancel, rejected (**6.2:1 AA** text-on-tint). |

#### 4. Typography Direction
- **Mood:** Crisp, utilitarian geometric sans (Native system stack: SF Pro on iOS, Roboto on Android, Inter/system-ui on Web — zero custom font load delay in Expo Go).
- **Scale & Hierarchy:** Display `26/32` Bold (`-0.4` tracking), Section Title `18/24` Semibold, Card Title `15/20` Semibold, Body `14/20` Regular, Metadata/Caption `12/16` Medium, Micro Badge `11/14` Semibold.
- **Numeric Precision:** `fontVariant: ['tabular-nums']` on ratings (`4.9`), distances (`120m`), ETAs (`6 min`), and job counts.

#### 5. Component Styling
- **Cards:** Flat `#FFFFFF` (`radius 16`, `borderCurve: 'continuous'`, `1px #E4E7EC`), `16px` padding, max 3 data tiers (Header + Inline Metadata + Single Action Row). No nested shaded boxes.
- **Buttons:** `48px` height (`radius 12`), high-contrast `#2563EB` primary, `#EEF2F6` secondary, subtle `#FEF3F2` / `#B42318` destructive tonal button. Always single-line with `adjustsFontSizeToFit` (`minimumFontScale: 0.85`).
- **Inputs:** `48px` height (`radius 12`), `#F4F7FB` fill inside white sheets (`#FFFFFF` on canvas), `1.5px #2563EB` focus ring, clear `13px` top label and inline error text.
- **Badges:** Unified pill (`radius 9999`, `paddingVertical: 4`, `paddingHorizontal: 10`), tonal background + AA-compliant dark semantic text + `6px` status dot.
- **Sheets / Dialogs:** Unified `ConfirmBottomSheet` (`radius 24` top, `48dp` drag-handle hit zone, `rgba(11,21,40,0.48)` scrim, stacked or equal-width `48px` CTAs). Zero centered white `Modal` boxes.

#### 6. Navigation Approach
- **Floating Pill Tab Bar** anchored above safe-area bottom inset (`marginHorizontal: 16`, `radius 28`, `#FFFFFF` with subtle border & elevation):
  - **Seeker (5 slots):** Home · Find · **[Raised Cobalt AI Scan FAB]** · Requests · Profile (Messages accessible from Requests/Home or 4+FAB layout).
  - **Worker (4 slots):** Dashboard · Jobs · Messages · Profile with subtle `#EFF6FF` active pill behind icon + label.
  - Mandatory `104px` bottom scroll padding on all tabbed screens.

#### 7. Representative Screen Concepts (6 Benchmark Surfaces)
1. **Seeker Home:** Clean top bar (`Barangay Tinago, Cebu` with location pin, no misleading dropdown chevron + notification bell with dot) → **Compact horizontal AI Scan Banner** (`~88px` tall, dark navy pill card with camera icon + "Scan Damage with AI") → **2×2 Service Categories Grid** (Plumbing, Electrical, Carpentry, Appliance) → **Pinned Active Job Quick-Track Strip** (if active) → **Barangay Tinago Verified Promise** compact row. All primary entry points sit above the fold.
2. **Worker Dashboard:** Inset-aware `heroDark` (`#0B1528`) header (`paddingTop: insets.top + 12`) with **Avatar + Name + `★ 4.9`** on left, **Verified/Pending Pill + Bell** on right, and **1 full-width Online/Offline Dispatch Switch Bar** below → **3 Compact KPI Tiles** (Pending Leads, Active Jobs, Completed) cleanly spaced below the header (no cramped negative-margin overlap) → **Incoming Leads** list (max 2 visible + "View all") with unboxed `EmptyState` when idle.
3. **Request Details (Seeker & Worker Parity):** Active states use a **38% responsive OSRM Live Map** (route polyline + moving worker marker + resident pin) under a **single swipe-friendly white bottom sheet**: compact 4-stage progress bar (`Accepted · En Route · Arrived · In Service`), live ETA banner, flat inline counterparty row (Avatar + Name + Rating + Call/Chat circular `48dp` icon buttons), collapsible Problem Description + Diagnostic Photo thumbnail, and sticky `48px` primary stage CTA (`On the Way` / `Mark Arrived` / `Start Work` / `Complete Job`). Completed states render a single unified white summary card + inline `RatingPromptCard`.
4. **Confirmation Dialog (`ConfirmBottomSheet`):** Slides up from bottom (`radius 24` top), centered `36×4` drag handle inside a `48dp` touch zone, semantic icon badge (e.g., red warning circle for Cancel/Decline, cobalt info for Helpdesk), concise bold title, 1–2 line plain-language body, and full-width `48px` primary + secondary buttons with safe-area bottom padding.
5. **Profile Edit Form:** Keyboard-aware **Bottom Sheet** (not a centered box) with top drag handle, `<Header>`-style title + `X` (`48dp`) close button, 3 clean `#F4F7FB` filled inputs (`Full Name`, `Phone Number`, `Address / Purok`), and a pinned `48px` `Save Changes` primary button above the keyboard.
6. **Bottom Nav Bar:** Floating `#FFFFFF` pill (`height: 64`, `radius: 28`), outlined-to-filled `Ionicons`, `11px` Semibold labels, `#2563EB` active icon/text with soft `#EFF6FF` pill highlight, and a subtly raised `#2563EB` circular AI Scan FAB (`56×56`, spring scale on press) in Seeker Mode.

#### 8. Relevant Research References
Grab Dual-App & Map-First Tracking, Uber Driver Glanceable HUD, Apple HIG (Sheets, Tab Bars, Safe Areas), Material Design 3 (48dp targets, Standard motion, AA contrast).

#### 9. Benefits & Trade-offs
- **Benefits:** Highest visual continuity with FixMo's existing strong screens (`AuthScreen`, `ToastBanner`, `request.tsx`, `scan.tsx`); fastest scanning for workers in outdoor sunlight; directly resolves all 5 systemic audit issues without jarring existing users.
- **Trade-offs:** Floating tab bar requires disciplined `104px` bottom scroll padding across every tabbed screen; dark navy hero header in Worker Mode must be kept compact so it never feels heavy.

---

### Direction B — Friendly Community Service ("Barangay Warmth")

#### 1. Design Philosophy
Centers on **approachability, neighborly trust, and human warmth**. Direction B reframes FixMo from a "tech dispatch tool" into a **local Barangay Tinago neighborhood directory**—inspired by Airbnb's welcoming human profiles, TaskRabbit's friendly task cards, and M3 Expressive's soft organic shapes. Ideal for first-time or older residents who want reassurance that a verified neighbor is coming to help.

#### 2. Visual Identity
- **Spatial Architecture:** Soft editorial feed with generous breathing room (`20px` horizontal screen padding) and large rounded tonal blocks (`radius 20–24`). Instead of high-contrast dark navy headers, both Seeker and Worker modes stay in a warm, sunlit palette using soft teal and sand containers.
- **Surface Strategy:** Warm alabaster canvas (`#FAF8F5`) paired with pure `#FFFFFF` primary cards and warm stone (`#F3EFEA`) secondary containers. Minimal shadows; relies on warm tonal contrast and generous `16–20px` gaps.
- **Shape & Motion:** Pillowy, organic geometry (`radius 16` buttons, `radius 20` cards, `radius 28` sheets) with gentle, slightly livelier spring transitions (restrained M3 Expressive) and warm illustrated-feel category icon circles.

#### 3. Exact Semantic Color Palette (WCAG 2.2 AA Verified)
| Role | Token | Hex | Contrast Check & Usage |
| :--- | :--- | :--- | :--- |
| Canvas | `background` | `#FAF8F5` | Warm alabaster paper canvas; welcoming and glare-free. |
| Primary Surface | `surface` | `#FFFFFF` | Elevated cards, sheets, pro profiles. |
| Tonal Surface | `surfaceWarm` | `#F3EFEA` | Category tiles, input fills, soft banners. |
| Primary Brand | `accent` | `#0F766E` | Deep Civic Teal — calm, trustworthy (`#FFFFFF` text = **5.4:1 AA**). |
| Brand Tint | `accentLight` | `#F0FDFA` | Active tab pills, verified highlights (`#0F766E` on `#F0FDFA` = **5.1:1 AA**). |
| Community Highlight | `highlight` / `highlightLight` | `#C2410C` / `#FFF7ED` | Warm Terracotta for AI Scan highlight & rating stars (**5.2:1** on `#FFFFFF`; `#9A3412` on `#FFF7ED` = **7.5:1 AAA**). |
| Primary Text | `textPrimary` | `#1C1917` | Warm Stone 900 (**16.8:1** on `#FAF8F5`, **17.6:1** on `#FFFFFF`). |
| Secondary Text | `textSecondary` | `#57534E` | Warm Stone 600 (**7.0:1** on `#FAF8F5`, **7.4:1** on `#FFFFFF`). |
| Tertiary Text | `textTertiary` | `#78716C` | Hints & timestamps (**4.6:1** on `#FFFFFF` AA). |
| Hairline Border | `border` | `#E7E5E4` | Soft warm stone hairline. |
| Success | `success` / `successLight` | `#15803D` / `#F0FDF4` | Verified & available (**5.0:1 AA**). |
| Warning | `warning` / `warningLight` | `#B45309` / `#FFFBEB` | Pending docs & caution (**4.9:1 AA**). |
| Error | `error` / `errorLight` | `#B91C1C` / `#FEF2F2` | Cancelled & destructive (**6.1:1 AA**). |

#### 4. Typography Direction
- **Mood:** Warm, conversational, human-readable hierarchy (larger body text `15px` for older residents, friendly sentence-case headings like *"Good morning, Juan — what needs fixing?"*).
- **Scale:** Display `28/34` Bold, Section `19/26` Semibold, Card Title `16/22` Semibold, Body `15/22` Regular, Caption `13/18` Medium.

#### 5. Component Styling
- **Cards:** Soft `#FFFFFF` (`radius 20`, `1px #E7E5E4` or borderless tonal `#F3EFEA`), warm circular icon badges (`44×44` tinted circles), larger `52px` circular avatars with prominent green Barangay checkmarks.
- **Buttons:** Pill-shaped (`radius 9999`, `height 50`), Deep Teal `#0F766E` primary, Warm Stone `#F3EFEA` secondary, outlined terracotta accents.
- **Inputs:** Soft `#F3EFEA` filled (`radius 16`, `height 52`), borderless at rest, `1.5px #0F766E` border on focus.
- **Badges:** Rounded pills with friendly copy (*"Barangay Verified"*, *"Ready Today"*) and warm tonal fills.
- **Sheets / Dialogs:** Extra-rounded `radius 28` top modal sheets with warm `#FAF8F5` backdrop tint and spacious `24px` padding.

#### 6. Navigation Approach
- **Docked Full-Width Rounded-Top Bar** (`borderTopLeftRadius: 24`, `borderTopRightRadius: 24`, `#FFFFFF`, `1px #E7E5E4` top border) sitting flush with the bottom edge + safe-area inset:
  - Active destination uses a **Material 3 wide tonal pill** (`#CCFBF1` / `#F0FDFA`) around the filled icon, eliminating floating-bar overlap math while feeling cozy and unmistakable.
  - Seeker AI Scan sits as a prominent center teal-or-terracotta rounded-square pill inside the bar rather than a protruding FAB.

#### 7. Representative Screen Concepts (6 Benchmark Surfaces)
1. **Seeker Home:** Warm greeting (*"Maayong buntag! Need a hand in Tinago?"*) + Purok chip → **4 Large Tonal Category Tiles** (`#F3EFEA` cards with soft colored circular icons) → **Friendly AI Camera Card** (*"Not sure who to call? Snap a photo"*) in warm terracotta tint → **Nearby Verified Neighbors** horizontal avatar strip.
2. **Worker Dashboard:** Light, warm `#FFFFFF` / `#F0FDFA` top card (no dark navy banner) featuring a large friendly **Online / Resting Toggle Pill** with green/stone fill, warm greeting, and 4-document verification progress bar → **Today's Summary** 2-column warm tiles → **Neighbor Requests** stacked cards with large client avatars and plain-language schedule lines.
3. **Request Details:** Soft-framed rounded map card (`radius 20`, `35%` height) embedded at top of scroll (rather than full edge-to-edge bleed) → **Warm Status Banner** (*"Kuya Mario is on his way · ~6 mins"*) → **Neighbor Profile Card** with big circular photo, Barangay Verified stamp, and side-by-side pill `Message` & `Call` buttons → expandable job details + pill bottom CTA.
4. **Confirmation Dialog:** Rounded `28px` warm sheet with an illustrated-style tinted icon circle (`56×56`), reassuring conversational headline (*"Cancel this repair request?"*), plain-language explanation, and stacked full-width pill buttons (`Keep Request` primary teal / `Yes, Cancel` tonal red).
5. **Profile Edit Form:** Spacious bottom sheet with warm `#FAF8F5` header, `#FFFFFF` body, `52px` `#F3EFEA` rounded inputs, helper microcopy under Phone (*"Used only by your assigned technician"*), and a full-width pill `Save Profile` button.
6. **Bottom Nav Bar:** Full-width docked `#FFFFFF` bar with `24px` top corners, M3-style `#F0FDFA` active indicator pill, `12px` readable labels, and zero content-peeking-underneath issues.

#### 8. Relevant Research References
Airbnb DLS (Human-centered profiles, warm minimalism), TaskRabbit (Friendly home-task discovery), inDrive (Plain-language accessibility for non-tech-savvy users), Material Design 3 (Docked Navigation Bar + active pill).

#### 9. Benefits & Trade-offs
- **Benefits:** Extremely approachable for older or first-time Barangay Tinago residents; docked tab bar eliminates floating-bar overlap bugs; warm palette differentiates FixMo from generic blue apps.
- **Trade-offs:** Requires re-theming FixMo's existing well-rated dark navy `AuthScreen` (8.5/10), `ToastBanner` (9.0/10), and cobalt `request.tsx` (8.4/10); softer contrast and larger paddings reduce information density on Worker dispatch screens.

---

### Direction C — Professional Minimalist ("Editorial Trade Utility")

#### 1. Design Philosophy
Prioritizes **maximum clarity, zero decorative noise, and institutional credibility**. Inspired by Airbnb's borderless list discipline, Thumbtack's structured credentials ledger, and Apple HIG's typographic hierarchy, Direction C strips away drop shadows, colored banners, and multi-pill clutter in favor of **pure monochrome typography, hairline rules, and surgical semantic color**.

#### 2. Visual Identity
- **Spatial Architecture:** Hairline-divided vertical list architecture (like modern iOS Settings / Linear / Stripe Mobile). Instead of wrapping every item in a floating rounded card, lists sit cleanly on a pure `#FFFFFF` canvas separated by `1px` `#E2E8F0` inset dividers, with `#F8FAFC` subtle recessed bands used strictly for section headers or metadata strips.
- **Surface Strategy:** Flat, shadowless hierarchy (`Shadows.none` on cards; `1px` structural borders only). Elevation is reserved exclusively for modal sheets and floating map overlays.
- **Shape & Motion:** Crisp, architectural geometry (`radius 8` buttons/inputs, `radius 12` containers, `radius 20` sheets). Near-instant, zero-bounce linear/ease-out transitions (`150–200ms`) with subtle opacity press feedback.

#### 3. Exact Semantic Color Palette (WCAG 2.2 AA Verified)
| Role | Token | Hex | Contrast Check & Usage |
| :--- | :--- | :--- | :--- |
| Primary Canvas | `background` | `#FFFFFF` | Pure crisp canvas; zero white-on-white card collision because lists use hairlines. |
| Recessed Surface | `surfaceRecessed` | `#F8FAFC` | Input fills, metadata strips, section separators. |
| Primary Action | `primary` | `#0F172A` | Charcoal Slate 900 for primary CTAs & active tabs (`#FFFFFF` text = **17.8:1 AAA**). |
| Interactive Accent | `accent` | `#1D4ED8` | Links, focus borders, map polyline only (**6.7:1 AA+** on `#FFFFFF`). |
| Primary Text | `textPrimary` | `#09090B` | Zinc 950 (**19.9:1 AAA** on `#FFFFFF`). |
| Secondary Text | `textSecondary` | `#52525B` | Zinc 600 (**7.7:1 AAA** on `#FFFFFF`). |
| Tertiary Text | `textTertiary` | `#71717A` | Zinc 500 (**4.8:1 AA** on `#FFFFFF`). |
| Hairline Divider | `border` | `#E2E8F0` | Structural `1px` list dividers & subtle outlines. |
| Strong Border | `borderStrong` | `#CBD5E1` | Input borders & secondary button outlines. |
| Success | `success` / `successLight` | `#047857` / `#ECFDF5` | Verified dot & status text (**5.3:1 AA**). |
| Warning | `warning` / `warningLight` | `#B45309` / `#FFFBEB` | Pending status (**4.9:1 AA**). |
| Error | `error` / `errorLight` | `#BE123C` / `#FFF1F2` | Destructive actions & errors (**5.6:1 AA**). |

#### 4. Typography Direction
- **Mood:** High-craft editorial precision. Tight headline tracking (`-0.5`), uppercase tracked micro-labels (`11px`, `letterSpacing: 0.8`, `#71717A`) for section dividers, and tabular numbers for all metrics and timestamps.
- **Scale:** Display `24/30` Bold, Section Overline `11/14` Semibold Uppercase, Row Title `15/20` Semibold, Body `14/20` Regular, Inline Meta `13/18` Regular.

#### 5. Component Styling
- **Cards → Hairline Rows:** Lists (`Search`, `Requests`, `Leads`, `Profile`) use full-width flat rows with `1px #E2E8F0` bottom dividers instead of boxed cards—completely eliminating "card soup."
- **Buttons:** Crisp `46–48px` (`radius 10`), solid `#0F172A` primary, `1px #CBD5E1` outlined secondary, minimal text-only tertiary links.
- **Inputs:** `#F8FAFC` recessed fill (`radius 10`, `height 48`), `1px #E2E8F0` border tightening to `1.5px #0F172A` on focus.
- **Badges:** Ultra-minimal inline dot + text (`● Verified` / `● En Route`) or slim `radius 6` monochrome tags—zero pill soup.
- **Sheets / Dialogs:** Crisp `#FFFFFF` bottom sheets (`radius 20` top, `1px #E2E8F0` top edge) with left-aligned editorial title, hairline-separated details, and right-aligned or stacked `48px` monochrome/destructive actions.

#### 6. Navigation Approach
- **Flat Docked Hairline Tab Bar** (`#FFFFFF`, `1px #E2E8F0` top border, zero shadow, `height: 56 + insets.bottom`):
  - Crisp `1.5px` line icons switching to solid `#0F172A` on active tab with `11px` Medium labels.
  - Seeker AI Scan is a clean solid `#0F172A` rounded-rectangle icon button (`44×36`) centered in the bar—no floating overhang.

#### 7. Representative Screen Concepts (6 Benchmark Surfaces)
1. **Seeker Home:** Minimalist top bar (`Tinago, Cebu` + Bell) → **Bordered AI Scan Row** (clean `#F8FAFC` bar with camera icon + *"Identify a repair issue with AI"* + chevron) → **2×2 Hairline Category Grid** (crisp icons + title + 1-line subtitle) → **Active Request Ledger Row** (dot status + title + right chevron) → **Verified Standards** simple checklist.
2. **Worker Dashboard:** Pure `#FFFFFF` top header (`insets.top + 12`) with Name, `● Verified` inline indicator, and a crisp **Segmented Online / Offline Switch** → **3-Column Hairline KPI Bar** (`Leads | Active | Done` separated by `1px` vertical dividers, zero boxed cards) → **Incoming Requests** clean hairline-divided rows with bold category, address, time, and compact `Accept` (`#0F172A`) / `Decline` (outline) buttons.
3. **Request Details:** Full-bleed **40% Map** with sharp monochrome route styling (or `#1D4ED8` route line) → **Flat White Sheet** (`radius 20` top, `1px #E2E8F0` top border) with a clean horizontal 4-dot timeline, hairline-separated counterparty row (`Avatar + Name + ★ 4.9 + Call/Message`), structured key-value rows (`Category`, `Location`, `Schedule`, `Notes`), and a full-width `#0F172A` sticky footer button.
4. **Confirmation Dialog:** Left-aligned editorial bottom sheet (`radius 20` top): bold `18px` title, concise `14px` `#52525B` explanation, `1px` divider, and a clean 2-button row (`Cancel` outlined `#CBD5E1` + `Confirm` `#0F172A` or `#BE123C`).
5. **Profile Edit Form:** Clean bottom sheet with `#FFFFFF` surface, uppercase `11px` field labels (`FULL NAME`, `PHONE`, `PUROK / ADDRESS`), `#F8FAFC` `48px` inputs, and a full-width `#0F172A` `Save Changes` footer bar.
6. **Bottom Nav Bar:** Flat `#FFFFFF` bar with `1px #E2E8F0` top hairline, `#71717A` inactive icons, `#0F172A` active icons/labels, zero floating shadows, and guaranteed clean scroll termination.

#### 8. Relevant Research References
Airbnb (Borderless whitespace hierarchy), Thumbtack (Structured credentials ledger), Apple HIG (Typographic hierarchy & iOS Settings list grammar), Material Design 3 (WCAG AAA high-contrast accessibility).

#### 9. Benefits & Trade-offs
- **Benefits:** Highest information density and zero card soup; ultra-fast rendering on budget Android devices (zero shadow overdraw); maximum WCAG AAA legibility in bright outdoor sunlight.
- **Trade-offs:** Monochrome `#0F172A` aesthetic can feel stark or overly corporate for a friendly Barangay community app; lacks the visual warmth and memorable brand energy of FixMo's cobalt identity; requires rewriting `AuthScreen` and `request.tsx` to match the monochrome look.

---

## Section 3: Recommended Direction

### Top Recommendation: **Direction A — Premium Modern Utility ("Civic Precision")**
*(Selectively enriched with Direction C's flat inline list discipline to eliminate card soup, and Direction B's plain-language microcopy for first-time Barangay Tinago residents.)*

### Why Direction A Is the Single Strongest Choice for FixMo

1. **Best Fit for Both User Personas (Residents & Technicians):**
   - **Barangay Tinago Residents** get an immediately recognizable, trustworthy civic-blue utility experience—fast above-the-fold access to the 4 repair categories, a sleek compact AI Camera Scan banner, and Grab-familiar Map-First booking and live GPS tracking.
   - **Verified Skilled Technicians** get high-contrast outdoor legibility, a clean inset-aware `heroDark` dispatch header with one unmistakable Online/Offline toggle, and map-first Request Details parity with Seeker Mode.
2. **Directly Fixes All 5 Systemic Audit Failures Without Throwing Away What Already Works:**
   - FixMo's highest-rated screens (`ToastBanner` 9.0, `NotificationCenterSheet` 8.8, `AuthScreen` 8.5, `request.tsx` 8.4, `request-details.tsx` 8.1, `scan.tsx` 8.0) **already live in Direction A's design language** (`#0B1528` dark anchors, `#F4F7FB` canvas, `#2563EB` cobalt accent, `ConfirmBottomSheet`, floating pill tab bars).
   - Adopting Direction A lets the V2 redesign elevate the weaker screens (`Worker Dashboard` 5.6, `Worker Job Orders` 5.4, `Worker Request Details` 6.0, `Seeker Requests` 5.8, `Seeker/Worker Profile` 5.9/5.5, and all 5 legacy `Modal`s at 3.5) to a unified **9/10 standard** instead of creating a fractured half-migrated UI.
3. **Borrowing the Best Cross-Direction Refinements:**
   - From **Direction C**: Eliminate nested gray boxes inside cards (`workerRow`, `clientRow`) and replace mixed-radius badge clutter in `search.tsx` with clean inline metadata (`★ 4.9 (12) · 50m · Verified`).
   - From **Direction B**: Use clear, reassuring plain-language microcopy in `ConfirmBottomSheet`, `EmptyState`, and `RatingPromptCard` so older or less tech-savvy residents feel confident at every step.
4. **100% Expo Go & Web Compatible (Zero Native Friction):**
   - Relies strictly on React Native core `StyleSheet`, `Animated`, `PanResponder`, `useWindowDimensions`, `react-native-safe-area-context`, `@expo/vector-icons` (`Ionicons`), `expo-haptics` (with safe web fallback), and system fonts.
   - No custom native modules, no heavy blur/WebGL shaders, and minimal shadow overdraw—ensuring smooth 60fps performance on budget Android phones in Cebu as well as Expo Web previews.

---

## Summary Comparison Matrix

| Criterion | Direction A: Premium Modern Utility *(Recommended)* | Direction B: Friendly Community Service | Direction C: Professional Minimalist |
| :--- | :--- | :--- | :--- |
| **Core Mood** | Trustworthy, fast, modern civic utility | Warm, neighborly, conversational | Crisp, editorial, zero-noise precision |
| **Canvas / Primary** | `#F4F7FB` / `#2563EB` + `#0B1528` | `#FAF8F5` / `#0F766E` + `#C2410C` | `#FFFFFF` / `#0F172A` + `#1D4ED8` |
| **Surface Grammar** | Cool canvas + crisp white `16px` cards & `24px` sheets | Warm paper + pillowy `20px` tonal blocks | Pure white + `1px` hairlines (no shadows) |
| **Navigation Feel** | Floating pill tab bar + raised AI Scan FAB | Docked rounded-top bar + M3 tonal pill | Flat docked hairline bar + compact center button |
| **Fit with Existing Strong Screens** | **Excellent** (extends Auth, Toast, Scan, Map Booking) | Low (requires full re-theme of Auth & Map flows) | Moderate (requires monochrome rewrite of heroes) |
| **Worker Outdoor Glanceability** | **High** (strong contrast & clear Online/Offline bar) | Moderate (softer contrast, lower density) | **Very High** (AAA monochrome contrast) |
| **Expo Go & Web Compatibility** | **100%** | **100%** | **100%** |
