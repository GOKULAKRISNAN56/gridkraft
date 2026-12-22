# Module 09 — Save / Export Tab (Tab 5: Download Icon)

**Editor Tab:** Tab 5 (Download arrow-into-tray icon — active with flush white top indicator line)

## 1. Exact UI Layout (As Shown in Reference Screenshot)

- **Top Preview Stage (pure black `#000000` background):**
  - Displays the finalized reference image + border + adjustments + grid overlay ready for export.
- **Control Panel (`#17283D` dark navy panel above bottom tabs):**
  - **Row 1 — `Filename`:**
    - Joined rounded black box (`#000000`, `1px solid #6E7885`):
      - Text input (`filename`, initialized from sanitized project title).
      - Format dropdown (`.png ▼`) opening blue `#2A76D9` popup: **`.png`**, **`.jpg`**, **`.pdf`**.
  - **Row 2 — `Resolution` + `Reset`:**
    - Joined rounded black box: Integer-only Width (`664`) | **`x`** | Integer-only Height (`940`) with **gold star badge** top-right when Pro locked.
    - Aspect ratio stays locked automatically (editing Width recalculates Height and vice versa).
    - **`Reset`** square button (refresh icon) restores default aspect-matched resolution.
  - **Row 3 — 3 Centered White Action Icons:**
    - **Share** (`Share2` — Web Share API with download fallback)
    - **Print** (`Printer` — true-mm `@page` print / Save as PDF)
    - **Download** (`Download` — saves exact `filename.ext` at exact `W × H` px)
- **Bottom Navigation Bar:** Solid blue (`#2574D9`), **Tab 5 (Download)** active with flush white top indicator bar.
