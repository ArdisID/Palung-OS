# PALUNG-OS Design Direction

Dial: ENERGY 4 / RHYTHM 3 / MOTION 2

## Design Read
Reading this as: public health supply-chain governance portal and multi-role operations workspace for Dinas Kesehatan administrators, Puskesmas pharmacists, and logistics couriers. High-contrast, modern, dimensional presentation on the public portal paired with high-clarity operational telemetry inside the workspaces, dial ENERGY 4 / RHYTHM 3 / MOTION 2.

## Visual Identity
- **Identity Motif:** Sleek geometric display & UI typography (`Urbanist` 500/600/700), deep Charcoal Void Ink (`#0B1120`) surfaces anchored against crisp Pure White (`#FFFFFF`) and Soft Mist (`#F6F7F9`) canvases, illuminated by high-contrast Electric Lime-Mint (`#DDF756` with `#0B1120` ink, > 14:1 contrast) focal containers and layered tilted telemetry previews.
- **Secondary Healthcare Accent:** Deep Teal (`#0F766E`) and Emerald (`#10B981`) mark active inter-facility distribution corridors, safe inventory thresholds, and verified audit ledgers.
- **Zero Static Grid Noise:** Clean open whitespace and crisp typographic scale replace repetitive background grids or decorative box borders across sections.

## Color Palette (WCAG AA Verified)
- **Canvas & Neutral Surfaces:**
  - `canvas` `#FFFFFF`: Pure White primary background.
  - `mist` `#F6F7F9`: Soft Mist secondary container and card surface.
  - `ink` `#0B1120` / `#0F172A`: Void Navy / Charcoal Ink for primary headings, solid dark pill CTAs, callout banners, and footer.
- **Signature Highlight:**
  - `lime` `#DDF756` (border `#C6E33D`, soft tint `#ECFCCB`): Electric Lime-Mint Hero Banner and emphasis accents. Text placed on `#DDF756` MUST use Dark Ink (`#0B1120`, 15.0:1 contrast) and NEVER white text.
- **Healthcare Brand & Semantic Status (Preserved Across Workspaces):**
  - `brand-700` `#0F766E` (hover `brand-800` `#0D5E58`): Deep Teal active corridor and primary workspace control token (5.47:1 with white text).
  - Kritis: border `#FECACA` (`#EF4444/40`), bg `#FEF2F2`, text `#B91C1C` (5.91:1).
  - Waspada: border `#FDE68A` (`#F59E0B/40`), bg `#FFFBEB`, text `#B45309` (4.84:1).
  - Aman: border `#A7F3D0` (`#10B981/40`), bg `#ECFDF5`, text `#047857` (5.21:1).
  - Surplus: border `#BFDBFE` (`#3B82F6/40`), bg `#EFF6FF`, text `#1D4ED8` (6.16:1).

## Typography
- **Heading / Display (`Urbanist` 500, 600, 700):** Clean geometric-humanist display typography matching the ProFinance Dribbble aesthetic, using SemiBold (`600`) for primary headlines with tight negative tracking instead of heavy `800` weights.
- **Body / UI (`Urbanist` 400, 500, 600):** Airy single-story geometric sans proportions across copy blocks, pill buttons, navigation items, and dense pharmacy tables.
- **Monospace (`JetBrains Mono` 400, 500, 600, 700):** Reserved strictly for batch IDs, MCDS formula breakdowns, 6-digit courier handover tokens, and audit identifiers.

## Antislop Overrides & Boundaries
- No fabricated metrics or misleading claims (R-17, R-19, R-36, R-38): landing telemetry and public transparency counters derive directly from `INITIAL_SEED` and carry explicit `[DATA SIMULASI]` markers when running locally.
- Glassmorphism capped strictly to sticky chrome (`sticky` landing navbar and mobile Courier dock) per R-10; layered hero cards use opaque crisp surfaces with dimensional elevation.
- Zero em dashes across UI copy, documentation, and code comments (R-02).
- Every navigation link, modal trigger, and quick-access control performs a real route/state transition (R-24, R-26).
