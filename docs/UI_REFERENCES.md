# FixMo — Future UI Design References

Use this file to log UI screenshots/mockups placed in `docs/references/` so we can analyze their layout and adapt them to FixMo's design system (`src/constants/theme.ts` & `src/components/`).

## How to Use
1. Drop your reference image into `docs/references/` (e.g., `docs/references/scan-screen-v2.png`).
2. Tell me which FixMo screen it's for (e.g., `(seeker)/scan.tsx` or `(worker)/requests.tsx`).
3. I will analyze the layout and log the exact component/token plan below before coding.

---

## Reference Log

| Ref ID | Image File | Target Screen | Status | Notes |
|---|---|---|---|---|
| **UI-01** | *(Add image to `docs/references/`)* | `—` | Pending | Waiting for first reference |

---

## Analysis Template *(Copy for each new reference)*

### `UI-XX` — [Screen Name]
- **Reference Image:** `./references/filename.png`
- **Target Route:** `src/app/...`
- **Layout Breakdown:**
  - Header / top section:
  - Main content / cards / list:
  - Bottom action / navigation:
- **Components & Tokens to Reuse:**
  - From `src/components/`: (e.g., `ScreenContainer`, `Card`, `Button`, `StatusBadge`)
  - From `src/constants/theme.ts`: (e.g., `Colors.background`, `Colors.accent`, `Spacing.lg`)
- **What Changes vs. Current Screen:**
  - (List only the layout/UI differences to apply)
